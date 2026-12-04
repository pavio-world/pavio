import type React from "react";

export const SectionHead: React.FC<{ eyebrow: string; title: React.ReactNode; lead?: string; center?: boolean; id: string }> = ({
  eyebrow, title, lead, center, id,
}) => (
  <div className={center ? "ps-head-center" : undefined}>
    <p className="ps-eyebrow">{eyebrow}</p>
    <h2 className="ps-h2" id={id}>{title}</h2>
    {lead && <p className="ps-lead">{lead}</p>}
  </div>
);
