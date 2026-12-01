import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { adultFireBreath } from "../../lib/dragon-adult-breath";
import { useAdultDragonSequence } from "../../app/use-adult-dragon-sequence";
const decode = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  decode.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("Image", class { src = ""; decode = decode; });
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
});

test("76개 자세를 순서대로 한 번 표시하고 서기로 돌아온다", async () => {
  // Given
  const { result, unmount } = renderHook(() => useAdultDragonSequence(true, "fire", false, adultFireBreath));
  // When
  await act(async () => result.current.start());
  // Then
  for (let frame = 0; frame < 76; frame++) {
    expect(result.current).toMatchObject({ active: true, displayed: frame });
    await act(async () => vi.advanceTimersByTimeAsync(84));
  }
  expect(result.current).toMatchObject({ active: false, displayed: null, error: false });
  unmount(); expect(vi.getTimerCount()).toBe(0);
});

test("느린 이미지 로딩은 앞 자세를 유지하고 준비된 다음 자세부터 시간을 센다", async () => {
  // Given
  let resolveNext!: () => void;
  decode.mockImplementationOnce(() => Promise.resolve()).mockImplementationOnce(() => new Promise<void>(resolve => { resolveNext = resolve; }));
  const { result } = renderHook(() => useAdultDragonSequence(true, "fire", false, adultFireBreath));
  await act(async () => result.current.start());
  // When
  await act(async () => vi.advanceTimersByTimeAsync(1000));
  // Then
  expect(result.current.displayed).toBe(0);
  await act(async () => resolveNext());
  expect(result.current.displayed).toBe(1);
});

test("일시정지는 현재 자세를 유지하고 재개하면 다음 자세로 진행한다", async () => {
  // Given
  const { result, rerender } = renderHook(({ paused }) => useAdultDragonSequence(true, "fire", paused, adultFireBreath), { initialProps: { paused: false } });
  await act(async () => result.current.start());
  await act(async () => vi.advanceTimersByTimeAsync(84));
  // When
  rerender({ paused: true });
  await act(async () => vi.advanceTimersByTimeAsync(1000));
  // Then
  expect(result.current).toMatchObject({ active: true, displayed: 1 });
  rerender({ paused: false });
  await act(async () => vi.advanceTimersByTimeAsync(84));
  expect(result.current.displayed).toBe(2);
});

test("이미지 오류는 서기로 복귀하고 다음 요청에서 다시 시도한다", async () => {
  // Given
  decode.mockRejectedValue(new Error("decode failed"));
  const { result } = renderHook(() => useAdultDragonSequence(true, "fire", false, adultFireBreath));
  // When
  await act(async () => result.current.start());
  // Then
  expect(result.current).toMatchObject({ active: false, error: true });
  decode.mockResolvedValue(undefined);
  await act(async () => result.current.start());
  expect(result.current).toMatchObject({ active: true, displayed: 0, error: false });
});

test("움직임 줄이기는 최대 발사 자세만 300ms 표시한다", async () => {
  // Given
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
  const { result } = renderHook(() => useAdultDragonSequence(true, "fire", false, adultFireBreath));
  // When
  await act(async () => result.current.start());
  await act(async () => vi.advanceTimersByTimeAsync(299));
  // Then
  expect(result.current).toMatchObject({ active: true, displayed: 39 });
  await act(async () => vi.advanceTimersByTimeAsync(1));
  expect(result.current.active).toBe(false);
});

test("백그라운드·선택 전환·자격 해제는 재생을 취소하고 숨긴 화면은 시작하지 않는다", async () => {
  // Given
  const { result, rerender } = renderHook(({ enabled, key }) => useAdultDragonSequence(enabled, key, false, adultFireBreath), { initialProps: { enabled: true, key: "one" } });
  await act(async () => result.current.start());
  // When
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  act(() => document.dispatchEvent(new Event("visibilitychange")));
  await act(async () => result.current.start());
  // Then
  expect(result.current.active).toBe(false);
  hidden.mockReturnValue(false);
  await act(async () => result.current.start());
  rerender({ enabled: true, key: "two" });
  expect(result.current.active).toBe(false);
  await act(async () => result.current.start());
  rerender({ enabled: false, key: "two" });
  await act(async () => result.current.start());
  expect(result.current.active).toBe(false);
});
