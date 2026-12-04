export class ApiResponseError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
export async function readApiResponse(response: Response): Promise<any> {
  if (response.status === 204) return null;
  const text = await response.text();
  let body: any;
  try { body = text.trim() ? JSON.parse(text) : null; } catch {
    if (response.ok) throw new ApiResponseError('The server returned an unexpected response. Try again.', response.status);
  }
  if (!response.ok) {
    const message = typeof body?.error === 'string' ? body.error :
      response.status === 404 ? 'This API endpoint is unavailable. The server may need updating.' :
      response.status === 401 ? 'Your login expired. Sign in again.' :
      response.status >= 500 ? 'The server is unavailable. Try again shortly.' : `Request failed (HTTP ${response.status}).`;
    throw new ApiResponseError(message, response.status);
  }
  return body;
}
