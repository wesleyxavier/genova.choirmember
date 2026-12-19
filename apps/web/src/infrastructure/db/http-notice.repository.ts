import { apiFetch } from "../http/api-fetch";
export interface Notice {
  id: string;
  choirId: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface INoticeRepository {
  listByChoir(choirId: string): Promise<Notice[]>;
  save(notice: Notice): Promise<void>;
  delete(id: string): Promise<void>;
}

const NOTICES_STORAGE_KEY = "choirmember_notices_cache_v1";

export class LocalNoticeCache implements INoticeRepository {
  private memory = new Map<string, Notice>();

  private readAll(): Notice[] {
    if (typeof window !== "undefined" && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(NOTICES_STORAGE_KEY);
        if (raw) {
          return JSON.parse(raw) as Notice[];
        }
      } catch {
        // Fallback to in-memory map
      }
    }
    return Array.from(this.memory.values());
  }

  private writeAll(notices: Notice[]): void {
    this.memory = new Map(notices.map((n) => [n.id, n]));
    if (typeof window !== "undefined" && window.localStorage) {
      try {
        window.localStorage.setItem(NOTICES_STORAGE_KEY, JSON.stringify(notices));
      } catch {
        // Ignore storage quota errors
      }
    }
  }

  async listByChoir(choirId: string): Promise<Notice[]> {
    return this.readAll()
      .filter((n) => n.choirId === choirId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async save(notice: Notice): Promise<void> {
    const all = this.readAll().filter((n) => n.id !== notice.id);
    all.push(notice);
    this.writeAll(all);
  }

  async delete(id: string): Promise<void> {
    const all = this.readAll().filter((n) => n.id !== id);
    this.writeAll(all);
  }
}

export class HttpNoticeRepository implements INoticeRepository {
  constructor(
    private readonly cache: INoticeRepository = new LocalNoticeCache(),
    private readonly fetchFn: typeof fetch = apiFetch
  ) {}

  async listByChoir(choirId: string): Promise<Notice[]> {
    try {
      const response = await this.fetchFn(
        `/api/notices?choirId=${encodeURIComponent(choirId)}`,
        { method: "GET" }
      );
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} listing notices`);
      }
      const notices = (await response.json()) as Notice[];
      await Promise.all(
        notices.map((notice) => this.cache.save(notice).catch(() => undefined))
      );
      return notices;
    } catch {
      return this.cache.listByChoir(choirId);
    }
  }

  async save(notice: Notice): Promise<void> {
    const response = await this.fetchFn("/api/notices", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(notice),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} saving notice`);
    }
    await this.cache.save(notice).catch(() => undefined);
  }

  async delete(id: string): Promise<void> {
    const response = await this.fetchFn(
      `/api/notices?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} deleting notice`);
    }
    await this.cache.delete(id).catch(() => undefined);
  }
}
