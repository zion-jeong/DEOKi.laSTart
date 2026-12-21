import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import TopBar from "../../components/ui/TopBar.jsx";
import { BottomActions, Content, Screen } from "../../components/ui/Screen.jsx";
import Button from "../../components/ui/Button.jsx";
import { Heading, RoleCard, Steps } from "../../components/ui/controls.jsx";

/* Figma: COM_회원가입 1 회원 유형 선택 (사용자 50:54 / 보호자 60:218) — S03 · S08 */
export default function SignupRole() {
  const [params] = useSearchParams();
  const [role, setRole] = useState(params.get("role") === "guardian" ? "guardian" : "senior");
  const navigate = useNavigate();

  return (
    <Screen>
      <TopBar title="회원가입" back />
      <Content>
        {/* 나중에_할일: S08(보호자)은 단계 표시 없음 */}
        {role === "senior" ? <Steps current={1} total={2} label="역할 고르기" /> : <div className="h-[32px]" />}
        <Heading title="어떤 분이 가입하시나요?" desc="가입 유형에 따라 쓰는 화면이 달라요" />
        <div role="radiogroup" aria-label="가입 유형" className="flex flex-col gap-lg">
          <RoleCard
            emoji="🧓"
            title="사용자"
            desc="로봇과 함께 생활하는 본인"
            selected={role === "senior"}
            onSelect={() => setRole("senior")}
          />
          <RoleCard
            emoji="👨‍👩‍👧"
            title="보호자"
            desc="사용자의 상태와 알림을 확인하는 가족"
            selected={role === "guardian"}
            onSelect={() => setRole("guardian")}
          />
        </div>
        {/* 보호자 화면: 준비 중, 직접 요청 전까지 수정 금지 */}
        {role === "guardian" && (
          <div className="rounded-2xl bg-subtle px-xl py-lg text-center">
            <p className="text-body text-muted">보호자 회원가입은 준비 중이에요.</p>
          </div>
        )}
      </Content>
      <BottomActions>
        {/* 보호자 화면: 준비 중, 직접 요청 전까지 수정 금지 */}
        <Button disabled={role === "guardian"} onClick={() => navigate(`/signup/${role}`)}>
          다음
        </Button>
      </BottomActions>
    </Screen>
  );
}
