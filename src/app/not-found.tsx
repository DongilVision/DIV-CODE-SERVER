import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="empty-state empty-state--page">
      <span className="empty-state__icon"><Compass size={26} /></span>
      <h2>페이지를 찾을 수 없습니다</h2>
      <p className="muted">주소가 바뀌었거나 없는 페이지입니다.</p>
      <Link href="/" className="btn btn--primary btn--md">대시보드로 이동</Link>
    </div>
  );
}
