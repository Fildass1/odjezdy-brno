import { renderHook, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { useLocation } from '../useLocation';

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));
const m = Location as jest.Mocked<typeof Location>;
const pos = (lat: number, lon: number) => ({ coords: { latitude: lat, longitude: lon } }) as never;

beforeEach(() => jest.resetAllMocks());

describe('useLocation', () => {
  it('is pending, then granted with the fresh fix', async () => {
    let release: (v: never) => void = () => {};
    m.requestForegroundPermissionsAsync.mockReturnValue(new Promise((r) => (release = r)) as never);
    m.getLastKnownPositionAsync.mockResolvedValue(pos(1, 2));
    m.getCurrentPositionAsync.mockResolvedValue(pos(3, 4));
    const { result } = await renderHook(() => useLocation());
    expect(result.current.status).toBe('pending');
    release({ status: 'granted' } as never);
    await waitFor(() => expect(result.current.coords).toEqual({ lat: 3, lon: 4 }));
    expect(result.current.status).toBe('granted');
    expect(m.getLastKnownPositionAsync).toHaveBeenCalledWith({ maxAge: 300000 });
    expect(m.getCurrentPositionAsync).toHaveBeenCalledWith({ accuracy: 3 });
  });

  it('maps denied permission to denied', async () => {
    m.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' } as never);
    const { result } = await renderHook(() => useLocation());
    await waitFor(() => expect(result.current.status).toBe('denied'));
    expect(result.current.coords).toBeNull();
  });

  it('maps granted without any fix to unavailable', async () => {
    m.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' } as never);
    m.getLastKnownPositionAsync.mockResolvedValue(null);
    m.getCurrentPositionAsync.mockRejectedValue(new Error('no fix'));
    const { result } = await renderHook(() => useLocation());
    await waitFor(() => expect(result.current.status).toBe('unavailable'));
  });

  it('keeps the cached fix when the fresh one fails', async () => {
    m.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' } as never);
    m.getLastKnownPositionAsync.mockResolvedValue(pos(1, 2));
    m.getCurrentPositionAsync.mockRejectedValue(new Error('x'));
    const { result } = await renderHook(() => useLocation());
    await waitFor(() => expect(result.current.coords).toEqual({ lat: 1, lon: 2 }));
    expect(result.current.status).toBe('granted');
  });
});
