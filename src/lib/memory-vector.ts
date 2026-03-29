import { ChromaClient, Collection } from "chromadb";

const CHROMA_URL = "http://127.0.0.1:8100";
const COLLECTION_NAME = "claude_memory_observations";

let client: ChromaClient | null = null;
let collection: Collection | null = null;
let available = false;

async function getCollection(): Promise<Collection | null> {
  if (collection && available) return collection;

  try {
    if (!client) {
      client = new ChromaClient({ path: CHROMA_URL });
    }
    // Test connection
    await client.heartbeat();
    collection = await client.getOrCreateCollection({
      name: COLLECTION_NAME,
      metadata: { "hnsw:space": "cosine" },
    });
    available = true;
    return collection;
  } catch {
    available = false;
    return null;
  }
}

/**
 * Index an observation in ChromaDB for vector search.
 * Uses ChromaDB's default embedding model.
 */
export async function indexObservation(
  id: number,
  text: string,
  metadata: { project: string; type: string; tool_name: string; created_at: string }
): Promise<boolean> {
  const col = await getCollection();
  if (!col) return false;

  try {
    await col.add({
      ids: [`obs_${id}`],
      documents: [text],
      metadatas: [metadata],
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Semantic search across observations using vector similarity.
 */
export async function vectorSearch(
  query: string,
  project?: string,
  limit = 20
): Promise<{ id: number; distance: number; document: string }[]> {
  const col = await getCollection();
  if (!col) return [];

  try {
    const where = project ? { project } : undefined;
    const results = await col.query({
      queryTexts: [query],
      nResults: limit,
      where,
    });

    if (!results.ids[0]) return [];

    return results.ids[0].map((idStr, i) => ({
      id: parseInt(idStr.replace("obs_", "")),
      distance: results.distances?.[0]?.[i] ?? 0,
      document: results.documents?.[0]?.[i] ?? "",
    }));
  } catch {
    return [];
  }
}

/**
 * Check if ChromaDB is available.
 */
export async function isChromaAvailable(): Promise<boolean> {
  try {
    if (!client) client = new ChromaClient({ path: CHROMA_URL });
    await client.heartbeat();
    return true;
  } catch {
    return false;
  }
}
