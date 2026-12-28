/**
 * The one place HTTP happens — features never call `fetch` (or axios) directly.
 * A real app would wrap axios here; `fetch` keeps the example dependency-free.
 */
export class HttpClientService {
  public constructor(private readonly baseUrl: string) {}

  public async get<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'GET' });
  }

  public async post<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  private async request<T>(path: string, init: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, init);
    if (!response.ok) {
      throw new Error(`HTTP ${String(response.status)} on ${path}`);
    }
    // A `void` endpoint answers with an empty body, which `response.json()` rejects.
    const body = await response.text();
    // Validating payloads belongs at this edge (e.g. with zod); the example trusts the API.
    return (body === '' ? undefined : JSON.parse(body)) as T;
  }
}

export const httpClientService = new HttpClientService('https://api.example.com/v1');
