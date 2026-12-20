"use client";

import Link from "next/link";
import { Mascot } from "page-mascot";

type SiteHeaderProps = { active?: "study" | "content" };

function StudyIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <path d="M4.5 5.5c2.8-.9 5.3-.4 7.5 1.3v12c-2.2-1.7-4.7-2.2-7.5-1.3z" />
      <path d="M19.5 5.5c-2.8-.9-5.3-.4-7.5 1.3v12c2.2-1.7 4.7-2.2 7.5-1.3z" />
      <path d="M7 9h2.5M7 12h2.5m5 0H17" />
    </svg>
  );
}

function ContentIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <path d="M5 4.75h9l5 5v9.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1Z" />
      <path d="M14 5v5h5M8 14h8m-8 3h6" />
    </svg>
  );
}

export default function SiteHeader({ active = "study" }: SiteHeaderProps) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="brand-cluster">
          <div className="mascot-well">
            <Mascot
              className="brand-mascot"
              directions="/mascots/granny-directions.webp"
              reactions="/mascots/granny-reactions.webp"
              size={70}
              label="cô giáo tiếng Anh"
            />
          </div>
          <Link className="brand-copy" href="/" aria-label="Phiếu Ôn, trang chủ">
            <span className="brand-name">PHIẾU ÔN</span>
            <span className="brand-caption">Cô giáo tiếng Anh</span>
          </Link>
        </div>
        <nav className="header-links" aria-label="Điều hướng chính">
          <Link className="header-link" href="/" aria-current={active === "study" ? "page" : undefined}>
            <StudyIcon />
            <span>Ôn tập</span>
          </Link>
          <Link className="header-link" href="/noi-dung" aria-current={active === "content" ? "page" : undefined}>
            <ContentIcon />
            <span>Nội dung</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}