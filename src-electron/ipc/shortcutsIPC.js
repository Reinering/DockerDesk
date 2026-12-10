import { ipcMain, dialog, shell } from 'electron'
import { shortcuts, delShortcutsById } from '../actions/shortcuts.js'
import { generateUuid } from 'app/src-electron/common/utils.js'


function toShortcutItem(node) {
  return {
    id: node.id,
    containerId: node.container_id,
    nodeId: node.node_id,
    websiteName: node.name,
    website: node.url,
    iconText: node.label,
    iconColor: node.color,
    icon: node.icon,
    fontSize: node.font_size,
    prevId: node.prev_id,
    pageNo: node.page_no
  }
}

// 按 prevId 链把同一页的节点排好序。
// 正常情况下从头节点（prevId === '0'）一路走到尾；
// 遇到脏数据（孤儿节点、环、多分支）时不会丢数据，未入链的节点按原顺序补在末尾。
function orderByChain(page) {
  if (page.length <= 1) {
    return page.slice()
  }

  const byPrevId = new Map()
  for (const node of page) {
    const key = String(node.prevId)
    if (!byPrevId.has(key)) {
      byPrevId.set(key, [])
    }
    byPrevId.get(key).push(node)
  }

  const ordered = []
  const used = new Set()
  let prevId = '0'

  while (true) {
    const candidates = byPrevId.get(prevId)
    const node = candidates && candidates.find(item => ! used.has(item))
    if (! node) {
      break
    }

    used.add(node)
    ordered.push(node)
    prevId = String(node.id)
  }

  if (ordered.length !== page.length) {
    console.warn(`短链接排序: 页面中有 ${page.length - ordered.length} 个节点不在 prevId 链上，已按原始顺序补在末尾`)
    for (const node of page) {
      if (! used.has(node)) {
        ordered.push(node)
      }
    }
  }

  return ordered
}

// 按 page_no 分组、排序，返回以 page_no 为下标的数组（保持原有返回结构）
function groupShortcutsByPage(rows) {
  const pagesMap = new Map()
  for (const node of rows) {
    const p = node.page_no
    if (!pagesMap.has(p)) {
      pagesMap.set(p, [])
    }
    pagesMap.get(p).push(toShortcutItem(node))
  }

  const finalData = []
  for (const p of [...pagesMap.keys()].sort((a, b) => a - b)) {
    finalData[p] = orderByChain(pagesMap.get(p))
  }

  return finalData
}


export function registerShortcutsIpcHandlers(win) {

  ipcMain.handle('getShortcutss', async (event) => {
    try {
      const result = await shortcuts.getShortcutss()
      if (!Array.isArray(result)) {
        return result
      }

      return { success: true, data: groupShortcutsByPage(result) }
    } catch (error) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('addShortcuts', async (event, data) => {
    try {
      const res = JSON.parse(data)
      const value = {
        id: generateUuid(),
        container_id: res.containerId,
        node_id: res.nodeId,
        name: res.websiteName,
        url: res.website,
        label: res.iconText,
        color: res.iconColor,
        icon: res.icon,
        font_size: res.fontSize,
        prev_id: res.prevId,
        create_time: Date.now(),
        modify_time: null,
        delete_time: null,
        delete_flags: 0,
        page_no: res.pageNo,
      }

      return shortcuts.addShortcuts(value)
        .then((result) => {
          return result
        })
    } catch (error) {
      return { success: false, error: error.message }
    }

  })

  ipcMain.handle('editShortcuts', async (event, data) => {
    try {
      const res = JSON.parse(data)
      const value = {
        id: res.id,
        container_id: res.containerId,
        node_id: res.nodeId,
        name: res.websiteName,
        url: res.website,
        label: res.iconText,
        color: res.iconColor,
        icon: res.icon,
        font_size: res.fontSize,
        modify_time: Date.now(),
        delete_time: null,
        delete_flags: 0,
      }

      return shortcuts.updateShortcuts(value).then((result) => {
        return result
      })
    } catch (error) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('updatesShortcutsById', async (event, data) => {
    try {
      return shortcuts.updatesShortcutsById(data).then((result) => {
        if (result.success ) {
          return result
        } else {
          return { success: false, error: result }
        }
      })
    } catch (error) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('updatesShortcutsByPage', async (event, data) => {
    try {
      return shortcuts.updatesShortcutsByPage(data).then((result) => {
        if (result.success ) {
          return result
        } else {
          return { success: false, error: result }
        }
      })
    } catch (error) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('updatesPageShortcutsByPage', async (event, data) => {
    try {
      return shortcuts.updatesPageShortcutsByPage(data).then((result) => {
        if (result.success ) {
          return result
        } else {
          return { success: false, error: result }
        }
      })
    } catch (error) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('deleteShortcuts', async (event, id) => {
    return delShortcutsById(id)
  })

  ipcMain.handle('delShortcutsByContainerId', async (event, id) => {
    try {
      const result = await shortcuts.getShortcutsByContainerId(id)
      if (!Array.isArray(result) || result.length === 0) {
        return result
      }

      let i = 0
      for (const item of result) {
        const result1 = await delShortcutsById(item.id)
        if (result1.success) {
          i += 1
        }
      }

      return { success: true, data: i }
    } catch (e) {
      return { success: false, error: e.message }
    }
  })

  ipcMain.handle('getLastShortcutsByPage', async (event, data) => {
    try {
      const result = await shortcuts.getLastShortcutsByPage(data)
      if (!Array.isArray(result)) {
        return result
      }
      if (result.length === 0) {
        return { success: true, data: '' }
      }

      const ordered = orderByChain(result.map(toShortcutItem))
      return { success: true, data: ordered[ordered.length - 1] }
    } catch (error) {
      return { success: false, error: error.message }
    }
  })
}
