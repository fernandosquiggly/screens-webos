import { openDB, type IDBPDatabase } from 'idb'

const DB_NAME    = 'screens-media'
const DB_VERSION = 1
const STORE      = 'files'

export interface MediaFile {
  key: string          // "{campaignName}/{filename}"
  campaignName: string
  filename: string
  mimeType: string
  data: ArrayBuffer
  order: number
}

let _db: IDBPDatabase | null = null

async function getDB() {
  if (!_db) {
    _db = await openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'key' })
          store.createIndex('byCampaign', 'campaignName')
        }
      },
    })
  }
  return _db
}

export async function saveFile(file: MediaFile) {
  const db = await getDB()
  await db.put(STORE, file)
}

export async function getFilesByCampaign(campaignName: string): Promise<MediaFile[]> {
  const db = await getDB()
  const files = await db.getAllFromIndex(STORE, 'byCampaign', campaignName)
  return files.sort((a, b) => a.order - b.order)
}

export async function getAllCampaignNames(): Promise<string[]> {
  const db = await getDB()
  const all = await db.getAll(STORE)
  return [...new Set(all.map(f => f.campaignName))]
}

export async function deleteCampaign(campaignName: string) {
  const db = await getDB()
  const tx = db.transaction(STORE, 'readwrite')
  const index = tx.store.index('byCampaign')
  let cursor = await index.openCursor(campaignName)
  while (cursor) {
    await cursor.delete()
    cursor = await cursor.continue()
  }
  await tx.done
}

export async function clearAll() {
  const db = await getDB()
  await db.clear(STORE)
}

/** Convert stored ArrayBuffer back to a blob URL for playback */
export function toBlobUrl(file: MediaFile): string {
  const blob = new Blob([file.data], { type: file.mimeType })
  return URL.createObjectURL(blob)
}
