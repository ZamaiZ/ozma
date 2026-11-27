"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import {
  FiChevronDown,
  FiChevronRight,
  FiFolderPlus,
  FiLayers,
  FiPlus,
} from "react-icons/fi"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  ManagementHeader,
  ManagementToolbar,
  ManagementEmpty,
  ManagementPagination,
  ListError,
  ListSkeleton,
} from "@/features/catalog/presentation/components/management/list-controls"
import {
  DataTable,
  type ManagementColumn,
} from "@/features/catalog/presentation/components/management/data-table"
import { MediaViewer } from "@/features/catalog/presentation/components/management/media-viewer"
import type {
  CatalogEntity,
  CatalogMedia,
  CatalogRecord,
  CatalogSort,
} from "@/features/catalog/application/contracts/catalog-read"
import { useCatalogService } from "../context/catalog-service-context"
import { CatalogPanels } from "./catalog-panels"
import { RecordContext, RecordMenu, type Act } from "./catalog-record-actions"
import { CatalogGrid, MediaThumb, RecordStatus } from "./catalog-grid"
import { ListCache, useCatalogList } from "../hooks/use-catalog-list"
import { useCatalogNavigation } from "../hooks/use-catalog-navigation"
import styles from "../styles/catalog-workspace.module.css"

const narrow = "(max-width: 767px)"
function subscribeWidth(callback: () => void) {
  const query = window.matchMedia(narrow)
  query.addEventListener("change", callback)
  return () => query.removeEventListener("change", callback)
}
function changed() {
  window.dispatchEvent(new Event("ozma:catalog-mutation"))
}

export function CatalogWorkspace() {
  const [cache] = useState(() => new Map())
  return (
    <ListCache.Provider value={cache}>
      <Workspace />
    </ListCache.Provider>
  )
}

function Workspace() {
  const catalog = useCatalogService()
  const { state, ready, update, setGuard } = useCatalogNavigation()
  const {
    entity,
    search,
    active,
    page,
    pageSize,
    sort,
    direction,
    grid: desktopGrid,
    request,
    panelTab,
  } = state
  const [version, setVersion] = useState(0)
  const [media, setMedia] = useState<{
    media: CatalogMedia
    itemName: string
  } | null>(null)
  const [failure, setFailure] = useState("")
  const commands = useRef(new Set<string>())
  const mobile = useSyncExternalStore(
    subscribeWidth,
    () => window.matchMedia(narrow).matches,
    () => false
  )
  const grid = mobile || desktopGrid
  const status = active ? "active" : "inactive"
  const list = useCatalogList(
    {
      entity,
      search,
      status,
      page,
      pageSize,
      sortBy: sort,
      sortDirection: direction,
    },
    version,
    ready && !grid
  )
  useEffect(() => {
    const invalidate = () => setVersion((v) => v + 1)
    window.addEventListener("ozma:catalog-changed", invalidate)
    return () => window.removeEventListener("ozma:catalog-changed", invalidate)
  }, [])
  useEffect(() => {
    if (
      ready &&
      !grid &&
      list.loaded &&
      page > Math.max(1, Math.ceil(list.total / pageSize))
    )
      update({ page: Math.max(1, Math.ceil(list.total / pageSize)) }, true)
  }, [ready, list.loaded, list.total, page, pageSize, grid, update])
  const onAction = useCallback<Act>(
    (record, action) => {
      setFailure("")
      if (action !== "status") {
        update({
          request: {
            entity: record.entity,
            id: record.id,
            mode: action === "edit" ? "edit" : "detail",
            confirmDelete: action === "delete",
          },
          panelTab: "detail",
        })
        return
      }
      if (commands.current.has(record.id)) return
      commands.current.add(record.id)
      void catalog
        .setCatalogStatus(
          record.entity,
          record.id,
          !record.isActive,
          record.revision
        )
        .then(changed)
        .catch((error: unknown) => {
          setFailure(
            error instanceof Error
              ? error.message
              : "Não foi possível alterar o status."
          )
          changed()
        })
        .finally(() => commands.current.delete(record.id))
    },
    [catalog, update]
  )
  const fields = useMemo(() => {
    const cols: ManagementColumn<CatalogRecord>[] = []
    if (entity === "exercise")
      cols.push({
        id: "media",
        label: "Mídia",
        render: (r) =>
          r.entity === "exercise" && (
            <MediaThumb
              media={r.media}
              open={(media) => setMedia({ media, itemName: r.name })}
            />
          ),
      })
    cols.push({
      id: "name",
      label: "Nome",
      sort: true,
      render: (r) => (
        <button className="mg-name" onClick={() => onAction(r, "detail")}>
          {r.name}
        </button>
      ),
    })
    if (entity === "exercise")
      cols.push({
        id: "muscleGroupName",
        label: "Grupo muscular",
        sort: true,
        render: (r) => r.entity === "exercise" && r.muscleGroupName,
      })
    else
      cols.push({
        id: "exerciseCount",
        label: "Exercícios",
        sort: true,
        render: (r) => r.entity === "group" && r.exerciseCount,
      })
    cols.push(
      {
        id: "isActive",
        label: "Status",
        sort: true,
        render: (r) => <RecordStatus record={r} />,
      },
      {
        id: "actions",
        label: "Ações",
        render: (r) => <RecordMenu record={r} onAction={onAction} />,
      }
    )
    return cols
  }, [entity, onAction])
  function applySort(key: string) {
    if (key === sort && direction === "desc")
      update({ sort: "name", direction: "asc", page: 1 })
    else
      update({
        sort: key as CatalogSort,
        direction: key === sort ? "desc" : "asc",
        page: 1,
      })
  }
  const createGroup = () =>
    update({ request: { mode: "create", entity: "group" }, panelTab: "detail" })
  const createExercise = (groupId?: string) =>
    update({
      request: { mode: "create", entity: "exercise", groupId },
      panelTab: "detail",
    })
  if (!ready) return null
  return (
    <section className={styles.workspace}>
      <RevealGroup mode="sequence" staggerMs={55} maxSlots={3}>
      <RevealItem key="catalog-header">
      <ManagementHeader
        title="Catálogo de exercícios"
        breadcrumb={
          <>
            <FiLayers />
            <span>Administração</span>
            <FiChevronRight />
            <strong aria-current="page">Exercícios</strong>
          </>
        }
        actions={
          <ButtonGroup aria-label="Criar registro">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button className="mg-create-trigger" />}
              >
                <span className="flex items-center gap-1.5 px-4">
                  <FiPlus />
                  Criar
                </span>
                <span className="flex h-full items-center border-l border-primary-foreground/25 px-3">
                  <FiChevronDown />
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem className="min-h-11" onClick={createGroup}>
                  <FiFolderPlus />
                  Grupo muscular
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="min-h-11"
                  onClick={() => createExercise()}
                >
                  <FiPlus />
                  Exercício
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </ButtonGroup>
        }
      />
      </RevealItem>
      <RevealItem key="catalog-toolbar">
      <ManagementToolbar
        search={search}
        onSearch={(s) => update({ search: s, page: 1 })}
        active={active}
        onActive={(a) => update({ active: a, page: 1 })}
        grid={desktopGrid}
        onGrid={(value) => update({ grid: value })}
        placeholder={
          entity === "exercise"
            ? "Buscar exercícios…"
            : "Buscar grupos musculares…"
        }
      />
      </RevealItem>
      {failure && (
        <RevealItem key="catalog-error" delayMs={0} revealImmediately className="mg-error" role="alert">
          {failure}
          <Button variant="ghost" onClick={() => setFailure("")}>
            Fechar
          </Button>
        </RevealItem>
      )}
      <RevealItem key="catalog-stage" as="section" className={styles.stage}>
      <Tabs
        value={entity}
        onValueChange={(v) =>
          update({
            entity: v as CatalogEntity,
            page: 1,
            sort: "name",
            direction: "asc",
          })
        }
      >
        <TabsList variant="line" aria-label="Tipo de registro">
          <TabsTrigger value="exercise">Exercícios</TabsTrigger>
          <TabsTrigger value="group">Grupos musculares</TabsTrigger>
        </TabsList>
        {(["exercise", "group"] as const).map((tab) => (
          <TabsContent key={tab} value={tab} className="mg-results">
            {entity === tab &&
              (grid ? (
                <CatalogGrid
                  groupsOnly={entity === "group"}
                  search={search}
                  status={status}
                  version={version}
                  createGroup={createGroup}
                  create={createExercise}
                  view={(media, itemName) => setMedia({ media, itemName })}
                  onAction={onAction}
                />
              ) : (
                <div aria-busy={list.busy} className="mg-table-surface">
                  {!list.loaded && !list.error && <ListSkeleton />}
                  {list.loaded && (
                    <>
                      <DataTable
                        fields={fields}
                        data={list.rows}
                        sort={sort}
                        direction={direction}
                        onSort={applySort}
                        onOpen={(r) => onAction(r, "detail")}
                        wrapRow={(r, row) => (
                          <RecordContext
                            key={r.id}
                            record={r}
                            onAction={onAction}
                          >
                            {row}
                          </RecordContext>
                        )}
                      />
                      {!list.rows.length && !list.error && (
                        <ManagementEmpty
                          title={
                            search
                              ? "Nenhum resultado encontrado"
                              : !active
                                ? "Nenhum registro inativo"
                                : entity === "group"
                                  ? "Nenhum grupo muscular cadastrado"
                                  : "Nenhum exercício ativo"
                          }
                          description={
                            search
                              ? "Experimente outro termo de busca."
                              : undefined
                          }
                          action={
                            !search &&
                            active && (
                              <Button
                                variant="outline"
                                onClick={
                                  entity === "group"
                                    ? createGroup
                                    : () => createExercise()
                                }
                              >
                                <FiPlus />
                                {entity === "group"
                                  ? "Novo grupo"
                                  : "Novo exercício"}
                              </Button>
                            )
                          }
                        />
                      )}
                      <ManagementPagination
                        page={page}
                        pageSize={pageSize}
                        total={list.total}
                        onPage={(value) => update({ page: value })}
                        onSize={(size) => update({ pageSize: size, page: 1 })}
                      />
                    </>
                  )}
                  {list.error && (
                    <ListError error={list.error} retry={list.retry} />
                  )}
                </div>
              ))}
          </TabsContent>
        ))}
      </Tabs>
      </RevealItem>
      </RevealGroup>
      <CatalogPanels
        request={request}
        onClose={() => update({ request: null, panelTab: "detail" })}
        onChanged={changed}
        onEdit={() => {
          if (request && request.mode !== "create")
            update({
              request: { entity: request.entity, id: request.id, mode: "edit" },
              panelTab: "detail",
            })
        }}
        onOpenExercise={(id) =>
          update({
            entity: "exercise",
            page: 1,
            sort: "name",
            direction: "asc",
            request: { mode: "detail", entity: "exercise", id },
            panelTab: "detail",
          })
        }
        panelTab={panelTab}
        onPanelTab={(value) => update({ panelTab: value })}
        setGuard={setGuard}
        version={version}
      />
      {media && (
        <MediaViewer
          key={media.media.id}
          media={media.media}
          itemName={media.itemName}
          onClose={() => setMedia(null)}
        />
      )}
    </section>
  )
}
