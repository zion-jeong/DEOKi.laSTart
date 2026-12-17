const CHECK_INTERVAL = 30 * 60 * 1000;

// 빌드할 때마다 파일 이름이 바뀌므로, 서버의 첫 화면이 가리키는 파일로 새 버전인지 안다.
const scriptPath = (page) => page.querySelector('script[type="module"][src]')?.getAttribute("src");

async function updateIfNew() {
  // 글자를 입력하는 중이면 내용이 사라지지 않게 다음 확인 때로 미룬다.
  if (document.hidden || document.activeElement?.matches("input, textarea, select")) return;
  try {
    const response = await fetch("/", { cache: "no-store" });
    if (!response.ok) return;
    const latest = scriptPath(new DOMParser().parseFromString(await response.text(), "text/html"));
    if (latest && latest !== scriptPath(document)) window.location.reload();
  } catch {
    // 인터넷이 끊긴 경우. 다음에 다시 확인한다.
  }
}

/** 설치한 앱을 다시 깔지 않아도, 앱으로 돌아올 때와 30분마다 새 버전으로 바꾼다. */
export function startAutoUpdate() {
  document.addEventListener("visibilitychange", updateIfNew);
  setInterval(updateIfNew, CHECK_INTERVAL);
}
