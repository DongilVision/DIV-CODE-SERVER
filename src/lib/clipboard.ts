/** 클립보드 복사. 실패하면 false (브라우저 기본 대화상자는 띄우지 않는다) */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
