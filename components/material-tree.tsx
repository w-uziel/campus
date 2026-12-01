"use client";

import { useState } from "react";
import Link from "next/link";
import type { Material } from "@/lib/types";
import { MaterialDownloadAction } from "./course-material-action";
import { SketchIcon, type SketchIconName } from "./ui/sketch-icon";

const icons: Record<Material["type"], SketchIconName> = { folder: "folder", file: "file", link: "link", page: "page", assignment: "clipboard" };

function Node({ item, courseId }: { item: Material; courseId: string }) {
  const [open, setOpen] = useState(false);
  const folder = item.type === "folder";
  const content = <>
    {folder ? <SketchIcon name={open ? "chevron-down" : "chevron-right"} size={14} /> : <span className="material-indent" />}
    <SketchIcon className={folder ? "material-folder-icon" : undefined} style={folder && item.folderColor ? { color: item.folderColor } : undefined} name={icons[item.type]} size={17} />
    <span className="material-title">{item.title}</span>
    <span className="material-kind">{item.type}</span>
  </>;
  return <div className="material-node">
    <div className="material-row-group">
      {!folder && item.url ? (
        item.url.startsWith("/")
          ? <Link className="material-row" href={item.url} title={item.availability}>{content}</Link>
          : <a className="material-row" href={item.url} target="_blank" rel="noreferrer" title={item.availability}>{content}</a>
      ) : folder ? (
        <button type="button" className="material-row" onClick={() => setOpen((value) => !value)} aria-expanded={open}>{content}</button>
      ) : <div className="material-row" title={item.availability}>{content}</div>}
      <MaterialDownloadAction courseId={courseId} item={item} />
    </div>
    {folder && open && <div className="material-children">{item.children?.map((child) => <Node item={child} courseId={courseId} key={child.id} />)}</div>}
  </div>;
}

export function MaterialTree({ items, courseId }: { items: Material[]; courseId: string }) {
  return <div>{items.length ? items.map((item) => <Node key={item.id} item={item} courseId={courseId} />) : <p className="muted-copy content-card-body">No materials available in this data source.</p>}</div>;
}
