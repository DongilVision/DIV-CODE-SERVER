import { CloudOff } from "lucide-react";
import { Button } from "@/components/form/Button";

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card empty-state">
      <span className="empty-state__icon empty-state__icon--danger"><CloudOff size={22} /></span>
      <p><b>데이터를 불러오지 못했습니다</b></p>
      <p className="muted">{message}</p>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          다시 시도
        </Button>
      )}
    </div>
  );
}
