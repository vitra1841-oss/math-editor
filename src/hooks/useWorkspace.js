import { useState, useEffect, useRef } from 'react'
import {
  META_KEY,
  cleanDocumentNode,
  saveWorkspaceToDB,
  loadWorkspaceFromDB,
  listWorkspacesFromDB,
  deleteWorkspaceFromDB,
} from '../db/workspaces.js'

const migrateContent = (ws) => {
  if (ws.content) return ws.content
  if (Array.isArray(ws.pages)) {
    const allNodes = []
    ws.pages.forEach(page => {
      if (page.content && Array.isArray(page.content.content)) {
        allNodes.push(...page.content.content)
      }
    })
    return {
      type: 'doc',
      content: allNodes.length > 0 ? allNodes : [{ type: 'paragraph' }]
    }
  }
  return { type: 'doc', content: [{ type: 'paragraph' }] }
}

export function useWorkspace({ getCanvasData, onWorkspaceLoaded, editorRef, clearCanvasHistoryRef }) {
  // Single document state
  const [content, _setContent] = useState({ type: 'doc', content: [{ type: 'paragraph' }] })
  const contentRef = useRef(content)
  const setContent = (newContent) => {
    const value = typeof newContent === 'function' ? newContent(contentRef.current) : newContent;
    contentRef.current = value;
    _setContent(value);
  }

  const [restoreCounter, setRestoreCounter] = useState(0)

  // IndexedDB Auto-save states and refs
  const [saveStatus, setSaveStatus] = useState('All changes saved')
  const saveTimeoutRef = useRef(null)
  const isRestoringRef = useRef(true)
  const triggerAutoSaveRef = useRef(null)

  // Workspace Management States
  const [currentWorkspaceId, _setCurrentWorkspaceId] = useState(() => localStorage.getItem(META_KEY) || `ws-${Date.now()}`)
  const workspaceIdRef = useRef(currentWorkspaceId)
  const setCurrentWorkspaceId = (id) => {
    localStorage.setItem(META_KEY, id)
    workspaceIdRef.current = id
    _setCurrentWorkspaceId(id)
  }

  const [workspaceTitle, _setWorkspaceTitle] = useState('Untitled Document')
  const workspaceTitleRef = useRef(workspaceTitle)
  const setWorkspaceTitle = (title) => {
    workspaceTitleRef.current = title
    _setWorkspaceTitle(title)
  }

  const [workspacesList, setWorkspacesList] = useState([])
  const [isTransitioning, setIsTransitioning] = useState(false)

  // Trigger full IndexedDB auto-save
  const triggerAutoSave = () => {
    if (isRestoringRef.current) return;

    setSaveStatus('Saving...')
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }
    saveTimeoutRef.current = setTimeout(async () => {
      if (isRestoringRef.current) return;
      try {
        const { shapes, insertedImages, textBoxes } = getCanvasData();
        const workspaceData = {
          id: workspaceIdRef.current,
          title: workspaceTitleRef.current,
          content: contentRef.current,
          shapes,
          insertedImages,
          textBoxes,
        };
        await saveWorkspaceToDB(workspaceData)

        // Also update the workspace list title dynamically
        setWorkspacesList(prev => prev.map(ws => ws.id === workspaceData.id ? { ...ws, title: workspaceData.title } : ws))

        const timeStr = new Date().toLocaleTimeString()
        setSaveStatus(`Saved ${timeStr}`)
        setTimeout(() => {
          setSaveStatus('All changes saved')
        }, 3000)
      } catch (err) {
        console.error('Failed to auto-save to IndexedDB:', err)
        setSaveStatus('Save failed')
      }
    }, 1500);
  }
  triggerAutoSaveRef.current = triggerAutoSave

  const handleNewWorkspace = async () => {
    const newId = `ws-${Date.now()}`;

    // Auto-increment title if 'Untitled Document' already exists
    let baseTitle = 'Untitled Document';
    let title = baseTitle;
    let counter = 1;
    const existingTitles = workspacesList.map(ws => ws.title || 'Untitled Document');
    while (existingTitles.includes(title)) {
      title = `${baseTitle} (${counter})`;
      counter++;
    }

    const newDoc = {
      id: newId,
      title: title,
      content: { type: 'doc', content: [{ type: 'paragraph' }] },
      shapes: [],
      insertedImages: [],
      textBoxes: [],
      updatedAt: Date.now()
    };
    await saveWorkspaceToDB(newDoc);
    setWorkspacesList(prev => [...prev, newDoc]);
    await switchWorkspace(newId);
  };

  const switchWorkspace = async (id) => {
    if (id === workspaceIdRef.current) return;

    clearCanvasHistoryRef?.current?.();
    setIsTransitioning(true);
    await new Promise(r => setTimeout(r, 180)); // Wait for fade-out animation

    isRestoringRef.current = true;
    setCurrentWorkspaceId(id);
    const ws = await loadWorkspaceFromDB(id);
    if (ws) {
      setWorkspaceTitle(ws.title || 'Untitled Document');
      onWorkspaceLoaded({
        shapes: ws.shapes || [],
        insertedImages: ws.insertedImages || [],
        textBoxes: ws.textBoxes || []
      });

      const migrated = migrateContent(ws);
      const cleanedDoc = cleanDocumentNode(migrated);
      setContent(cleanedDoc);

      // Update the editor in place instead of remounting
      if (editorRef.current) {
        editorRef.current.commands.setContent(cleanedDoc, false);
      }
    }
    setTimeout(() => {
      isRestoringRef.current = false;
      setRestoreCounter(c => c + 1);
      setTimeout(() => {
        setIsTransitioning(false); // Start fade-in animation
      }, 50);
    }, 100);
  };

  const deleteCurrentWorkspace = async () => {
    if (workspacesList.length <= 1) return; // Don't delete last workspace
    if (!window.confirm("Are you sure you want to delete this document? This cannot be undone.")) return;

    const currentId = workspaceIdRef.current;
    await deleteWorkspaceFromDB(currentId);

    const newList = workspacesList.filter(ws => ws.id !== currentId);
    setWorkspacesList(newList);

    if (newList.length > 0) {
      await switchWorkspace(newList[0].id);
    }
  };

  const onContentChange = (json) => {
    if (isRestoringRef.current) return;
    setContent(json);
    triggerAutoSave();
  }

  // Restore initial content from IndexedDB on App Load
  useEffect(() => {
    const initWorkspace = async () => {
      try {
        isRestoringRef.current = true;
        const list = await listWorkspacesFromDB();
        setWorkspacesList(list);

        let activeId = localStorage.getItem(META_KEY);
        let workspace = null;

        if (activeId) {
          workspace = await loadWorkspaceFromDB(activeId);
        }

        if (!workspace && list.length > 0) {
          activeId = list[0].id;
          workspace = await loadWorkspaceFromDB(activeId);
          setCurrentWorkspaceId(activeId);
        }

        if (workspace) {
          setCurrentWorkspaceId(workspace.id);
          setWorkspaceTitle(workspace.title || 'Untitled Document');
          onWorkspaceLoaded({
            shapes: workspace.shapes || [],
            insertedImages: workspace.insertedImages || [],
            textBoxes: workspace.textBoxes || []
          });

          const migrated = migrateContent(workspace);
          const cleanedDoc = cleanDocumentNode(migrated);
          setContent(cleanedDoc);
          setRestoreCounter(prev => prev + 1);
          if (editorRef.current) {
            editorRef.current.commands.setContent(cleanedDoc, false);
          }
        } else {
          // Create new fallback workspace
          const newId = `ws-${Date.now()}`;
          setCurrentWorkspaceId(newId);
          const newDoc = {
            id: newId,
            title: 'Untitled Document',
            content: { type: 'doc', content: [{ type: 'paragraph' }] },
            shapes: [],
            insertedImages: [],
            textBoxes: [],
            updatedAt: Date.now()
          };
          await saveWorkspaceToDB(newDoc);
          setWorkspacesList([newDoc]);
          setContent(newDoc.content);
          setRestoreCounter(prev => prev + 1);
        }
      } catch (err) {
        console.error('Failed to restore workspace:', err);
      } finally {
        setTimeout(() => {
          isRestoringRef.current = false;
        }, 300);
      }
    }
    initWorkspace();
  }, [])

  // 30-Second Interval Backup Auto-save
  useEffect(() => {
    const interval = setInterval(() => {
      if (!isRestoringRef.current) {
        triggerAutoSaveRef.current?.();
      }
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  return {
    content,
    setContent,
    restoreCounter,
    setRestoreCounter,
    saveStatus,
    setSaveStatus,
    currentWorkspaceId,
    setCurrentWorkspaceId,
    workspaceTitle,
    setWorkspaceTitle,
    workspacesList,
    setWorkspacesList,
    isTransitioning,
    setIsTransitioning,
    isRestoringRef,
    contentRef,
    workspaceIdRef,
    workspaceTitleRef,
    triggerAutoSave,
    handleNewWorkspace,
    switchWorkspace,
    deleteCurrentWorkspace,
    onContentChange,
  }
}
