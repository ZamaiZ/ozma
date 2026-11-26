"use client"

import { useEffect, useRef, useState } from "react"
import { FaChevronLeft, FaChevronRight } from "react-icons/fa6"
import { NativeSelect } from "@/components/ui/native-select"

export function ManagementPagination({
  page,
  pageSize,
  total,
  onPage,
  onSize,
}: {
  page: number
  pageSize: number
  total: number
  onPage: (p: number) => void
  onSize: (s: number) => void
}) {
  const ref = useRef<HTMLElement>(null)
  const [width, setWidth] = useState(600)
  useEffect(() => {
    if (!ref.current) return
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width)
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  const last = Math.ceil(total / pageSize)
  const slots = Math.max(3, Math.min(15, Math.floor((width - 390) / 44)))
  const pages = new Set<number>()
  if (last) {
    pages.add(1)
    pages.add(last)
    pages.add(page)
    for (let distance = 1; pages.size < Math.min(slots, last); distance++) {
      if (page - distance > 1) pages.add(page - distance)
      if (page + distance < last && pages.size < slots)
        pages.add(page + distance)
    }
  }
  const ordered = [...pages].sort((a, b) => a - b)
  return (
    <footer ref={ref} className="mg-pagination">
      <span>
        Exibindo {total ? (page - 1) * pageSize + 1 : 0}–
        {Math.min(page * pageSize, total)} de {total} itens
      </span>
      <NativeSelect
        aria-label="Itens por página"
        value={pageSize}
        onChange={(event) => onSize(Number(event.target.value))}
      >
        {[20, 50, 100, 200].map((n) => (
          <option key={n}>{n}</option>
        ))}
      </NativeSelect>
      <nav aria-label="Páginas">
        <button
          disabled={page <= 1}
          aria-label="Página anterior"
          onClick={() => onPage(page - 1)}
        >
          <FaChevronLeft />
        </button>
        {ordered.map((n, i) => (
          <span key={n}>
            {i > 0 && n - ordered[i - 1] > 1 && <i aria-hidden="true">…</i>}
            <button
              aria-current={n === page ? "page" : undefined}
              aria-label={`Página ${n}`}
              onClick={() => onPage(n)}
            >
              {n}
            </button>
          </span>
        ))}
        <button
          disabled={page >= last}
          aria-label="Próxima página"
          onClick={() => onPage(page + 1)}
        >
          <FaChevronRight />
        </button>
      </nav>
    </footer>
  )
}
