import { useEffect, useId, useState } from "react";

const SMALL_SCREEN_QUERY = "(max-width: 1180px)";

const SMALL_SCREEN_NOTICE =
  "This screen is small, so the preview stays at real letter-paper size and may need scrolling. For the best editing and print review, use a desktop or laptop computer. / 這個螢幕較小，所以預覽會維持實際 letter 紙張比例，可能需要捲動查看。若要獲得最佳編輯與列印檢視效果，建議使用桌上型或筆記型電腦。";

const DESKTOP_INSTRUCTION =
  "For the most reliable editing, document export, and print preview, use this tool on a desktop or laptop computer. Phone and tablet browsers can hide controls, shrink previews, or make generated output harder to verify. / 為了最穩定地編輯、匯出文件與檢查列印預覽，請使用桌上型或筆記型電腦。手機和平板瀏覽器可能會隱藏控制項、縮小預覽，或讓產生的輸出較難確認。";

function isPhoneOrTabletBrowser(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }

  const userAgent = navigator.userAgent;
  const platform = navigator.platform;
  const iPadOsDesktopMode = platform === "MacIntel" && navigator.maxTouchPoints > 1;

  return (
    iPadOsDesktopMode ||
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet|Kindle|Silk/i.test(
      userAgent,
    )
  );
}

function shouldShowSmallScreenModal(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  return window.matchMedia(SMALL_SCREEN_QUERY).matches || isPhoneOrTabletBrowser();
}

export function SmallScreenDeviceModal() {
  const titleId = useId();
  const [shouldShow, setShouldShow] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(SMALL_SCREEN_QUERY);
    const updateShouldShow = () => setShouldShow(shouldShowSmallScreenModal());

    updateShouldShow();
    mediaQuery.addEventListener("change", updateShouldShow);
    window.addEventListener("resize", updateShouldShow);

    return () => {
      mediaQuery.removeEventListener("change", updateShouldShow);
      window.removeEventListener("resize", updateShouldShow);
    };
  }, []);

  if (!shouldShow || dismissed) {
    return null;
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal-card small-screen-device-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="modal-header">
          <div>
            <h2 id={titleId}>Use a Desktop Computer / 請使用桌上型或筆記型電腦</h2>
            <p className="modal-subtitle">
              This tool works best with a full desktop screen. / 這個工具最適合在完整的電腦螢幕上使用。
            </p>
          </div>
          <button
            type="button"
            className="modal-close-button"
            onClick={() => setDismissed(true)}
            aria-label="Close desktop computer notice / 關閉使用電腦提醒"
          >
            ×
          </button>
        </header>

        <div className="modal-body">
          <div className="warning-banner">{SMALL_SCREEN_NOTICE}</div>
          <div className="lookup-preview">
            <strong>Recommendation / 建議</strong>
            <pre>{DESKTOP_INSTRUCTION}</pre>
          </div>
        </div>

        <footer className="modal-footer">
          <button type="button" className="action-button action-button-primary" onClick={() => setDismissed(true)}>
            Continue Anyway / 仍然繼續
          </button>
        </footer>
      </div>
    </div>
  );
}
