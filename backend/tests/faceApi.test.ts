import { describe, expect, it, vi, beforeEach } from 'vitest';
import axios from 'axios';

// Mock axios.create before importing faceApi.service
const mockGet = vi.fn();
const mockPost = vi.fn();
const mockDelete = vi.fn();

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('axios')>();
  return {
    ...actual,
    default: {
      ...actual.default,
      create: () => ({
        get: mockGet,
        post: mockPost,
        delete: mockDelete,
      }),
      isAxiosError: actual.default.isAxiosError,
    },
  };
});

import {
  checkFaceApiHealth,
  deleteEmployeeFace,
  getEmployeeFaceStatus,
  registerEmployeeFace,
  verifyEmployeeFace,
} from '../src/services/faceApi.service';

describe('Face API Service (Mocked Upstream)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('checks health endpoint', async () => {
    mockGet.mockResolvedValueOnce({ data: { status: 'ok', registered_vectors: 3 } });
    const res = await checkFaceApiHealth();
    expect(res).toEqual({ status: 'ok', registered_vectors: 3 });
    expect(mockGet).toHaveBeenCalledWith('/health');
  });

  it('gets employee face status with URL-encoded ID', async () => {
    mockGet.mockResolvedValueOnce({
      data: { emp_id: 'EMP-001', registered: true, angles: 5 },
    });
    const res = await getEmployeeFaceStatus('EMP-001');
    expect(res).toEqual({ emp_id: 'EMP-001', registered: true, angles: 5 });
    expect(mockGet).toHaveBeenCalledWith('/status/EMP-001');
  });

  it('registers 5 face angles', async () => {
    mockPost.mockResolvedValueOnce({
      data: { success: true, emp_id: 'EMP-001', registered_angles: 5 },
    });
    const imgs = ['a', 'b', 'c', 'd', 'e'];
    const res = await registerEmployeeFace('EMP-001', 'Test User', imgs);
    expect(res.registered_angles).toBe(5);
    expect(mockPost).toHaveBeenCalledWith('/register', {
      emp_id: 'EMP-001',
      name: 'Test User',
      images: imgs,
    });
  });

  it('rejects registration with 0 or >5 images', async () => {
    await expect(registerEmployeeFace('EMP-001', 'Test', [])).rejects.toThrow(
      /Between 1 and 5 face images/
    );
    await expect(
      registerEmployeeFace('EMP-001', 'Test', ['1', '2', '3', '4', '5', '6'])
    ).rejects.toThrow(/Between 1 and 5 face images/);
  });

  it('verifies employee face and preserves match boolean', async () => {
    mockPost.mockResolvedValueOnce({
      data: {
        match: false,
        score: 34.1,
        distance: 0.659,
        reason: 'Biometric Mismatch',
      },
    });
    const res = await verifyEmployeeFace('EMP-001', 'data:image/jpeg;base64,abc');
    expect(res.match).toBe(false);
    expect(res.score).toBe(34.1);
    expect(res.distance).toBe(0.659);
  });

  it('deletes employee face', async () => {
    mockDelete.mockResolvedValueOnce({
      data: { success: true, emp_id: 'EMP-001', deleted: 5 },
    });
    const res = await deleteEmployeeFace('EMP-001');
    expect(res.deleted).toBe(5);
    expect(mockDelete).toHaveBeenCalledWith('/EMP-001');
  });
});
