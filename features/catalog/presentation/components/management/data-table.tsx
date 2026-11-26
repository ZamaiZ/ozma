"use client"

import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"
import { useMemo, type ReactElement, type ReactNode } from "react"
import { FiArrowDown, FiArrowUp } from "react-icons/fi"
import { FaUpDown } from "react-icons/fa6"

const features = tableFeatures({})
export type ManagementColumn<T> = {
  id: string
  label: string
  sort?: boolean
  render: (row: T) => ReactNode
}

export function DataTable<T extends { id: string }>({
  data,
  fields,
  sort,
  direction,
  onSort,
  wrapRow,
  onOpen,
}: {
  data: T[]
  fields: ManagementColumn<T>[]
  sort: string
  direction: "asc" | "desc"
  onSort: (id: string) => void
  wrapRow: (record: T, row: ReactElement) => ReactNode
  onOpen: (record: T) => void
}) {
  const columns = useMemo(() => {
    const helper = createColumnHelper<typeof features, T>()
    return helper.columns(
      fields.map((field) =>
        helper.display({
          id: field.id,
          header: field.label,
          cell: (info) => field.render(info.row.original),
        })
      )
    )
  }, [fields])
  const table = useTable({
    features,
    columns,
    data,
    getRowId: (record) => record.id,
  })
  return (
    <div className="mg-table-wrap">
      <table className="mg-table">
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header, index) => {
                const field = fields[index]
                return (
                  <th
                    scope="col"
                    key={header.id}
                    aria-sort={
                      field.sort
                        ? sort === field.id
                          ? direction === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                        : undefined
                    }
                  >
                    {field.sort ? (
                      <button onClick={() => onSort(field.id)}>
                        {field.label}
                        {sort !== field.id ? (
                          <FaUpDown />
                        ) : direction === "asc" ? (
                          <FiArrowUp />
                        ) : (
                          <FiArrowDown />
                        )}
                      </button>
                    ) : (
                      <span
                        className={
                          field.id === "actions" || field.id === "media"
                            ? "sr-only"
                            : undefined
                        }
                      >
                        {field.label}
                      </span>
                    )}
                  </th>
                )
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) =>
            wrapRow(
              row.original,
              <tr
                onClick={(event) => {
                  if (
                    !(event.target as HTMLElement).closest(
                      "button,a,[role=menuitem]"
                    )
                  )
                    onOpen(row.original)
                }}
              >
                {row.getAllCells().map((cell) => (
                  <td key={cell.id}>
                    <table.FlexRender cell={cell} />
                  </td>
                ))}
              </tr>
            )
          )}
        </tbody>
      </table>
    </div>
  )
}
