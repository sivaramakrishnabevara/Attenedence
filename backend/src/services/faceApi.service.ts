import axios, { AxiosError, AxiosInstance } from 'axios';
import { env } from '../config/env';
import { AppError, ServiceUnavailableError } from '../utils/errors';

export interface FaceHealthResponse {
  status: string;
  registered_vectors: number;
  database_connected?: boolean;
  storage_backend?: string;
  detection_model?: string;
  recognition_model?: string;
}

export interface FaceStatusResponse {
  emp_id: string;
  registered: boolean;
  angles: number;
}

export interface FaceRegisterResponse {
  success: boolean;
  emp_id: string;
  registered_angles: number;
}

export interface FaceVerifyResponse {
  match: boolean;
  score: number;
  distance?: number;
  reason: string;
}

export interface FaceDeleteResponse {
  success: boolean;
  emp_id: string;
  deleted: number;
}

const faceClient: AxiosInstance = axios.create({
  baseURL: env.FACE_API_BASE_URL,
  timeout: env.FACE_API_TIMEOUT_MS,
  maxBodyLength: 18 * 1024 * 1024, // Keep below Nginx 20MB limit
  maxContentLength: 18 * 1024 * 1024,
  headers: {
    'Content-Type': 'application/json',
  },
});

function handleFaceApiError(error: unknown): never {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{ detail?: string; message?: string; reason?: string }>;

    if (axiosErr.code === 'ECONNABORTED' || axiosErr.code === 'ETIMEDOUT') {
      throw new ServiceUnavailableError(
        'Face Recognition API timed out. Please try again.',
        'FACE_API_TIMEOUT'
      );
    }

    if (!axiosErr.response) {
      throw new ServiceUnavailableError(
        'Face Recognition API is currently unavailable.',
        'FACE_API_UNAVAILABLE'
      );
    }

    const status = axiosErr.response.status;
    const data = axiosErr.response.data as
      | string
      | { detail?: string; message?: string; reason?: string }
      | undefined;
    const upstreamMsg =
      (typeof data === 'string' && data.trim()) ||
      (typeof data === 'object' && data !== null && typeof data.detail === 'string' && data.detail) ||
      (typeof data === 'object' && data !== null && typeof data.message === 'string' && data.message) ||
      (typeof data === 'object' && data !== null && typeof data.reason === 'string' && data.reason) ||
      'Face Recognition API returned an error.';

    if (status === 400 || status === 422) {
      throw new AppError(upstreamMsg, status, 'FACE_VALIDATION_ERROR');
    }

    if (status === 502 || status === 503) {
      throw new ServiceUnavailableError(
        'Face Recognition API is temporarily unavailable.',
        'FACE_API_UNAVAILABLE'
      );
    }

    throw new ServiceUnavailableError(
      `Face Recognition API error (${status}): ${upstreamMsg}`,
      'FACE_API_ERROR'
    );
  }

  if (error instanceof AppError) {
    throw error;
  }

  throw new ServiceUnavailableError(
    'Failed to communicate with Face Recognition API.',
    'FACE_API_UNAVAILABLE'
  );
}

/**
 * GET /api/faces/health (baseURL already ends with /api/faces)
 */
export async function checkFaceApiHealth(): Promise<FaceHealthResponse> {
  try {
    const res = await faceClient.get<FaceHealthResponse>('/health');
    if (!res.data || typeof res.data.status !== 'string') {
      throw new ServiceUnavailableError('Invalid health response from Face Recognition API');
    }
    return {
      status: res.data.status,
      registered_vectors: Number(res.data.registered_vectors ?? 0),
      database_connected: res.data.database_connected ?? (res.data.status === 'ok'),
      storage_backend: res.data.storage_backend,
      detection_model: res.data.detection_model,
      recognition_model: res.data.recognition_model,
    };
  } catch (error) {
    handleFaceApiError(error);
  }
}

/**
 * GET /api/faces/status/{emp_id}
 */
export async function getEmployeeFaceStatus(empId: string): Promise<FaceStatusResponse> {
  try {
    const encodedId = encodeURIComponent(empId);
    const res = await faceClient.get<FaceStatusResponse>(`/status/${encodedId}`);
    if (!res.data || typeof res.data.registered !== 'boolean') {
      throw new ServiceUnavailableError('Invalid status response from Face Recognition API');
    }
    return {
      emp_id: res.data.emp_id || empId,
      registered: res.data.registered,
      angles: Number(res.data.angles ?? 0),
    };
  } catch (error) {
    handleFaceApiError(error);
  }
}

/**
 * POST /api/faces/register
 */
export async function registerEmployeeFace(
  empId: string,
  name: string,
  images: string[]
): Promise<FaceRegisterResponse> {
  if (!Array.isArray(images) || images.length < 1 || images.length > 5) {
    throw new AppError('Between 1 and 5 face images are required for registration.', 400, 'INVALID_IMAGES');
  }

  try {
    const res = await faceClient.post<FaceRegisterResponse>('/register', {
      emp_id: empId,
      name,
      images,
    });

    if (!res.data || res.data.success !== true) {
      throw new AppError('Face registration did not succeed.', 400, 'FACE_REGISTRATION_FAILED');
    }

    return {
      success: res.data.success,
      emp_id: res.data.emp_id || empId,
      registered_angles: Number(res.data.registered_angles ?? images.length),
    };
  } catch (error) {
    handleFaceApiError(error);
  }
}

/**
 * POST /api/faces/verify
 * Uses ONLY the upstream API's actual `match` boolean.
 */
export async function verifyEmployeeFace(
  empId: string,
  image: string
): Promise<FaceVerifyResponse> {
  if (!image || typeof image !== 'string') {
    throw new AppError('Empty image payload.', 400, 'EMPTY_IMAGE');
  }

  try {
    const res = await faceClient.post<FaceVerifyResponse>('/verify', {
      emp_id: empId,
      image,
    });

    if (!res.data || typeof res.data.match !== 'boolean') {
      throw new ServiceUnavailableError('Invalid verification response from Face Recognition API');
    }

    return {
      match: res.data.match,
      score: Number(res.data.score ?? 0),
      distance: typeof res.data.distance === 'number' ? res.data.distance : undefined,
      reason: res.data.reason || (res.data.match ? 'Biometric Face Verified' : 'Biometric Mismatch'),
    };
  } catch (error) {
    handleFaceApiError(error);
  }
}

/**
 * DELETE /api/faces/{emp_id}
 */
export async function deleteEmployeeFace(empId: string): Promise<FaceDeleteResponse> {
  try {
    const encodedId = encodeURIComponent(empId);
    const res = await faceClient.delete<FaceDeleteResponse>(`/${encodedId}`);
    if (!res.data || res.data.success !== true) {
      throw new AppError('Face deletion did not succeed.', 400, 'FACE_DELETE_FAILED');
    }
    return {
      success: res.data.success,
      emp_id: res.data.emp_id || empId,
      deleted: Number(res.data.deleted ?? 0),
    };
  } catch (error) {
    handleFaceApiError(error);
  }
}
