import { useState, useEffect, useRef } from 'react'
import {
  META_KEY,
  cleanDocumentNode,
  saveWorkspaceToDB,
  loadWorkspaceFromDB,
  listWorkspacesFromDB,
  deleteWorkspaceFromDB,
} from '../db/workspaces.js'

const isPageJSONEmpty = (json) => {
  if (!json || !json.content) return true;
  if (json.content.length === 0) return true;
  if (json.content.length === 1) {
    const node = json.content[0];
    if (node.type === 'paragraph' && (!node.content || node.content.length === 0)) {
      return true;
    }
  }
  return false;
};

export function useWorkspace({ getCanvasData, onWorkspaceLoaded, editorsRef, setActiveEditor }) {
  // Multi-Page state
  const [pages, _setPages] = useState([{ id: 'page-1', content: { type: 'doc', content: [{ type: 'paragraph' }] } }])
  const pagesRef = useRef(pages)
  const setPages = (newPages) => {
    const value = typeof newPages === 'function' ? newPages(pagesRef.current) : newPages;
    pagesRef.current = value;
    _setPages(value);
  }
  const [activePageId, setActivePageId] = useState('page-1')
  const [restoreCounter, setRestoreCounter] = useState(0)

  // IndexedDB Auto-save states and refs
  const [saveStatus, setSaveStatus] = useState('All changes saved')
  const saveTimeoutRef = useRef(null)
  const isRestoringRef = useRef(true)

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
        const { shapes, insertedImages } = getCanvasData();
        const workspaceData = {
          id: workspaceIdRef.current,
          title: workspaceTitleRef.current,
          pages: pagesRef.current,
          shapes,
          insertedImages,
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
      pages: [{ id: 'page-1', content: { type: 'doc', content: [{ type: 'paragraph' }] } }],
      shapes: [],
      insertedImages: [],
      updatedAt: Date.now()
    };
    await saveWorkspaceToDB(newDoc);
    setWorkspacesList(prev => [...prev, newDoc]);
    await switchWorkspace(newId);
  };

  const switchWorkspace = async (id) => {
    if (id === workspaceIdRef.current) return;

    setIsTransitioning(true);
    await new Promise(r => setTimeout(r, 180)); // Wait for fade-out animation

    isRestoringRef.current = true;
    setActiveEditor(null); // Reset active editor to prevent referencing a destroyed editor instance during unmount
    setCurrentWorkspaceId(id);
    const ws = await loadWorkspaceFromDB(id);
    if (ws) {
      setWorkspaceTitle(ws.title || 'Untitled Document');
      onWorkspaceLoaded({
        shapes: ws.shapes || [],
        insertedImages: ws.insertedImages || []
      });

      const cleanedDoc = cleanDocumentNode(ws.pages);
      if (Array.isArray(cleanedDoc) && cleanedDoc.length > 0) {
        setPages(cleanedDoc);
        setActivePageId(cleanedDoc[0].id);
      } else {
        setPages([{ id: 'page-1', content: cleanedDoc }]);
        setActivePageId('page-1');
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

  const onPageContentChange = (pageId, json) => {
    if (isRestoringRef.current) return;

    // Update the changed page content
    let updatedPages = pagesRef.current.map(p => p.id === pageId ? { ...p, content: json } : p);

    // Check if any page (other than first page, index 0) is empty
    let pageRemoved = false;
    let targetFocusPageId = null;

    const filteredPages = [];
    for (let i = 0; i < updatedPages.length; i++) {
      const page = updatedPages[i];
      if (i > 0 && isPageJSONEmpty(page.content)) {
        pageRemoved = true;
        if (filteredPages.length > 0) {
          targetFocusPageId = filteredPages[filteredPages.length - 1].id;
        }
      } else {
        filteredPages.push(page);
      }
    }

    if (pageRemoved) {
      pagesRef.current = filteredPages;
      _setPages(filteredPages);

      if (targetFocusPageId) {
        setActivePageId(targetFocusPageId);
        const prevEditor = editorsRef.current[targetFocusPageId];
        if (prevEditor) {
          setTimeout(() => {
            prevEditor.commands.focus('end');
          }, 10);
        }
      }
    } else {
      pagesRef.current = updatedPages;
      _setPages(updatedPages);
    }

    triggerAutoSave();
  }

  const onBackspaceAtStart = (pageId) => {
    const curIndex = pagesRef.current.findIndex(p => p.id === pageId);
    if (curIndex <= 0) return; // Keep the first page always

    const prevPage = pagesRef.current[curIndex - 1];
    const prevPageId = prevPage.id;
    const currentEd = editorsRef.current[pageId];

    const isCurrentPageEmpty = currentEd && currentEd.isEmpty;

    if (isCurrentPageEmpty) {
      // Delete the current page
      pagesRef.current = pagesRef.current.filter(p => p.id !== pageId);
      _setPages(pagesRef.current);
    }

    // Focus the end of the previous page
    setActivePageId(prevPageId);
    const prevEditor = editorsRef.current[prevPageId];
    if (prevEditor) {
      prevEditor.commands.focus('end');
    }

    triggerAutoSave();
  };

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
            insertedImages: workspace.insertedImages || []
          });

          const cleanedDoc = cleanDocumentNode(workspace.pages);
          if (Array.isArray(cleanedDoc) && cleanedDoc.length > 0) {
            setPages(cleanedDoc);
            setRestoreCounter(prev => prev + 1);
            setActivePageId(cleanedDoc[0].id);
          } else {
            setPages([{ id: 'page-1', content: cleanedDoc }]);
            setRestoreCounter(prev => prev + 1);
            setActivePageId('page-1');
          }
        } else {
          // Create new fallback workspace
          const newId = `ws-${Date.now()}`;
          setCurrentWorkspaceId(newId);
          const newDoc = {
            id: newId,
            title: 'Untitled Document',
            pages: [{ id: 'page-1', content: { type: 'doc', content: [{ type: 'paragraph' }] } }],
            shapes: [],
            insertedImages: [],
            updatedAt: Date.now()
          };
          await saveWorkspaceToDB(newDoc);
          setWorkspacesList([newDoc]);
          setPages(newDoc.pages);
          setRestoreCounter(prev => prev + 1);
          setActivePageId('page-1');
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
        triggerAutoSave();
      }
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  return {
    pages,
    setPages,
    activePageId,
    setActivePageId,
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
    pagesRef,
    workspaceIdRef,
    workspaceTitleRef,
    triggerAutoSave,
    handleNewWorkspace,
    switchWorkspace,
    deleteCurrentWorkspace,
    onPageContentChange,
    onBackspaceAtStart,
  }
}
