const DB_NAME = 'math-editor-db'
const STORE_NAME = 'workspaces'
const SETTINGS_STORE = 'settings'

export const META_KEY = 'math-editor-active-workspace'

export const cleanDocumentNode = (node) => {
  if (!node || typeof node !== 'object') return node

  if (Array.isArray(node)) {
    return node.map(cleanDocumentNode)
  }

  if ('id' in node && 'content' in node) {
    return {
      ...node,
      content: cleanDocumentNode(node.content),
    }
  }

  const newNode = { ...node }
  if (Array.isArray(newNode.content)) {
    newNode.content = newNode.content
      .filter(Boolean)
      .map(cleanDocumentNode)
  }

  return newNode
}

const openDB = () => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 4)
    request.onupgradeneeded = (event) => {
      const db = event.target.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains(SETTINGS_STORE)) {
        db.createObjectStore(SETTINGS_STORE)
      }
    }
    request.onsuccess = (event) => {
      resolve(event.target.result)
    }
    request.onerror = (event) => {
      reject(event.target.error)
    }
  })
}

export const saveSetting = async (key, value) => {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(SETTINGS_STORE, 'readwrite')
    const store = transaction.objectStore(SETTINGS_STORE)
    const request = store.put(value, key)
    request.onsuccess = () => resolve()
    request.onerror = (e) => reject(e.target.error)
  })
}

export const loadSetting = async (key) => {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(SETTINGS_STORE, 'readonly')
    const store = transaction.objectStore(SETTINGS_STORE)
    const request = store.get(key)
    request.onsuccess = () => resolve(request.result)
    request.onerror = (e) => reject(e.target.error)
  })
}

export const saveWorkspaceToDB = async (workspace) => {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite')
    const store = transaction.objectStore(STORE_NAME)
    const request = store.put({ ...workspace, updatedAt: Date.now() })
    request.onsuccess = () => resolve()
    request.onerror = (e) => reject(e.target.error)
  })
}

export const loadWorkspaceFromDB = async (id) => {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly')
    const store = transaction.objectStore(STORE_NAME)
    const request = store.get(id)
    request.onsuccess = () => resolve(request.result)
    request.onerror = (e) => reject(e.target.error)
  })
}

export const listWorkspacesFromDB = async () => {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly')
    const store = transaction.objectStore(STORE_NAME)
    const request = store.getAll()
    request.onsuccess = () => resolve(request.result || [])
    request.onerror = (e) => reject(e.target.error)
  })
}

export const deleteWorkspaceFromDB = async (id) => {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite')
    const store = transaction.objectStore(STORE_NAME)
    const request = store.delete(id)
    request.onsuccess = () => resolve()
    request.onerror = (e) => reject(e.target.error)
  })
}
