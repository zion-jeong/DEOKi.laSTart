import { Moon, Sun } from "lucide-react";

import { Slider } from "../components/ui/controls.jsx";
import { Row } from "../components/ui/list.jsx";
import { Page } from "../components/ui/Screen.jsx";
import { BRIGHTNESS, FONT_SIZES, useDisplay } from "../hooks/useDisplay.js";

/* 화면 설정 (Figma: 사용자 · 보호자 같은 화면). 이 휴대폰에만 저장돼요 */
export default function DisplayPage({ guardian = false }) {
  const { brightness, font, change } = useDisplay();
  return (
    <Page title="화면 설정" back bell={!guardian} gap="gap-0">
      <Setting title="화면 밝기">
        <Slider
          label="화면 밝기"
          steps={BRIGHTNESS}
          value={brightness}
          onChange={(v) => change({ brightness: v })}
          before={<Moon size={24} />}
          after={<Sun size={24} />}
        />
      </Setting>
      <Setting title="글씨 크기">
        <Slider
          label="글씨 크기"
          steps={FONT_SIZES}
          value={font}
          onChange={(v) => change({ font: v })}
          before={<span className="text-[13px] font-medium">가</span>}
          after={<span className="text-[24px] font-bold">가</span>}
        />
      </Setting>
      {!guardian && <Row label="테마">기본</Row>}
    </Page>
  );
}

export function Setting({ title, right, children }) {
  return (
    <section className="flex flex-col gap-md border-b border-line px-xs py-xl">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <h2 className="text-body font-medium text-ink">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}
