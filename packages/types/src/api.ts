// Shared types between frontend and backend
// Add your API request/response shapes here

export interface ApiResponse<T> {
  data: T;
  message: string;
  success: boolean;
}

export interface HealthResponse {
  status: 'ok';
  timestamp: string;
}
