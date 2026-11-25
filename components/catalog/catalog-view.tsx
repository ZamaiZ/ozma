import Link from "next/link"
import previewStyles from "./admin-skeleton-preview.module.css"

import { LogoutForm } from "@/components/auth/auth-forms"
import { CatalogManager } from "@/components/catalog/catalog-manager"
import { Skeleton } from "@/components/ui/skeleton"
import {
  CatalogRealtimeProvider
} from "@/components/catalog/catalog-realtime-provider"
import { ThemeSelector } from "@/components/theme-selector"
import type { CatalogData, ExerciseRecord, MuscleGroupRecord } from "@/features/catalog/server"
import { OzmaLogo } from "@/ozma-brand-assets/web/OzmaLogo"

function CatalogFrame({
  children,
  displayName,
  userId,
  supabaseUrl,
  publishableKey,
  admin = false,
}: {
  children: React.ReactNode
  displayName?: string
  userId: string
  supabaseUrl: string
  publishableKey: string
  admin?: boolean
}) {
  return (
    <CatalogRealtimeProvider
      userId={userId}
      supabaseUrl={supabaseUrl}
      publishableKey={publishableKey}
    >
      <main className="catalog-screen">
        <header className="catalog-header">
          <Link href="/" aria-label="Ozma — início" className="catalog-header__brand">
            <OzmaLogo variant="horizontal" theme="auto" size={132} />
          </Link>
          <div className="catalog-header__actions">
            <ThemeSelector compact />
            <LogoutForm />
          </div>
        </header>

        <div className="catalog-content">
          <section className="catalog-intro">
            <div>
              <p className="auth-eyebrow">
                {admin ? "ADMINISTRAÇÃO" : "SEU ESPAÇO DE TREINO"}
              </p>
              <h1>
                {admin
                  ? "Monte a base dos seus treinos."
                  : displayName
                    ? `Olá, ${displayName}. Vamos treinar?`
                    : "Encontre seu próximo movimento."}
              </h1>
              <p className="catalog-intro__copy">
                {admin
                  ? "Grupos musculares e exercícios cadastrados aqui ficam disponíveis para todas as contas."
                  : "Explore os exercícios organizados por grupo muscular. O catálogo é compartilhado e atualizado ao vivo."}
              </p>
            </div>
            {admin ? (
              <div className="catalog-intro__count" aria-label="Catálogo compartilhado">
                <span>CATÁLOGO</span>
                <strong>GLOBAL</strong>
              </div>
            ) : null}
          </section>
          {children}
        </div>
      </main>
    </CatalogRealtimeProvider>
  )
}

function CatalogUnavailable() {
  return (
    <div className="catalog-notice" id="catalog-groups-title" role="status">
      <p className="catalog-section__eyebrow">CATÁLOGO INDISPONÍVEL</p>
      <h2>O catálogo ainda não está pronto.</h2>
      <p>
        A migração do catálogo precisa ser aplicada ao banco para liberar os grupos
        musculares e exercícios.
      </p>
    </div>
  )
}

function CatalogGroups({
  catalog,
}: {
  catalog: CatalogData
}) {
  if (!catalog.available) return <CatalogUnavailable />

  if (catalog.groups.length === 0) {
    return (
      <div className="catalog-empty" id="catalog-groups-title">
        <span className="catalog-empty__mark" aria-hidden="true">O</span>
        <div>
          <p className="catalog-section__eyebrow">PRIMEIRO PASSO</p>
          <h2>O catálogo está começando.</h2>
          <p>Os grupos e exercícios aparecerão aqui assim que forem cadastrados.</p>
        </div>
      </div>
    )
  }

  const exercisesByGroup = new Map<string, ExerciseRecord[]>()
  for (const group of catalog.groups) exercisesByGroup.set(group.id, [])
  for (const exercise of catalog.exercises) {
    exercisesByGroup.get(exercise.muscleGroupId)?.push(exercise)
  }

  return (
    <section className="catalog-section" aria-labelledby="catalog-groups-title">
      <div className="catalog-section__heading">
        <div>
          <p className="catalog-section__eyebrow">BIBLIOTECA DE MOVIMENTOS</p>
          <h2 id="catalog-groups-title">Por grupo muscular</h2>
        </div>
        <p className="catalog-section__summary">
          {catalog.groups.length} {catalog.groups.length === 1 ? "grupo" : "grupos"} ·{" "}
          {catalog.exercises.length}{" "}
          {catalog.exercises.length === 1 ? "exercício" : "exercícios"}
        </p>
      </div>
      <div className="catalog-groups">
        {catalog.groups.map((group, index) => {
          const exercises = exercisesByGroup.get(group.id) ?? []
          return (
            <article className="catalog-group-card" key={group.id}>
              <header className="catalog-group-card__heading">
                <span className="catalog-group-card__index" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3>{group.name}</h3>
                <span className="catalog-group-card__count">
                  {exercises.length} {exercises.length === 1 ? "exercício" : "exercícios"}
                </span>
              </header>
              {exercises.length ? (
                <ul className="catalog-exercise-list">
                  {exercises.map((exercise) => (
                    <li key={exercise.id}>
                      <span className="catalog-exercise-list__mark" aria-hidden="true" />
                      {exercise.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="catalog-group-card__empty">Ainda sem exercícios neste grupo.</p>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}

export function CatalogView({
  catalog,
  displayName,
  userId,
  supabaseUrl,
  publishableKey,
}: {
  catalog: CatalogData
  displayName?: string
  userId: string
  supabaseUrl: string
  publishableKey: string
}) {
  return (
    <CatalogFrame
      displayName={displayName}
      userId={userId}
      supabaseUrl={supabaseUrl}
      publishableKey={publishableKey}
    >
      <CatalogGroups catalog={catalog} />
    </CatalogFrame>
  )
}

function AdminSkeletonPreview() {
  return (
    <section
      className="catalog-section"
      aria-labelledby="admin-skeleton-preview-title"
    >
      <div className="catalog-section__heading">
        <div>
          <p className="catalog-section__eyebrow">PRÉVIA DO SISTEMA</p>
          <h2 id="admin-skeleton-preview-title">Carregamento em foco</h2>
        </div>
        <p className="catalog-section__summary">TEMA ATIVO</p>
      </div>
      <div className={previewStyles.panel}>
        <div className={previewStyles.copy}>
          <p className={previewStyles.eyebrow}>ESTADO DE CARREGAMENTO</p>
          <h3>Conteúdo em preparo, sem tela vazia.</h3>
          <p>
            Formas familiares sob uma luz mineral em movimento. O brilho acompanha
            o tema ativo e ganha presença no modo escuro.
          </p>
          <span className={previewStyles.tag}>
            <span className={previewStyles.tagDot} aria-hidden="true" />
            PRÉVIA ANIMADA
          </span>
        </div>
        <div
          className={previewStyles.canvas}
          role="img"
          aria-label="Exemplo animado do catálogo carregando, com título e três linhas de exercícios, adaptado ao tema ativo"
        >
          <div className={previewStyles.surface} aria-hidden="true">
            <div className={previewStyles.topline}>
              <Skeleton className="h-3 w-24" />
              <Skeleton className="size-7 rounded-full" />
            </div>
            <div className={previewStyles.catalogHead}>
              <Skeleton className="size-10 rounded-2xl" />
              <div className={previewStyles.headingCopy}>
                <Skeleton className="h-2.5 w-16" />
                <Skeleton className="h-4 w-40 max-w-full" />
              </div>
              <Skeleton className="size-6 rounded-lg" />
            </div>
            <div className={previewStyles.rows}>
              <div className={previewStyles.row}>
                <Skeleton className="size-9 rounded-xl" />
                <div className={previewStyles.rowCopy}>
                  <Skeleton className="h-3 w-32 max-w-full" />
                  <Skeleton className="h-2.5 w-20" />
                </div>
                <Skeleton className="size-6 rounded-lg" />
              </div>
              <div className={previewStyles.row}>
                <Skeleton className="size-9 rounded-xl" />
                <div className={previewStyles.rowCopy}>
                  <Skeleton className="h-3 w-28 max-w-full" />
                  <Skeleton className="h-2.5 w-16" />
                </div>
                <Skeleton className="size-6 rounded-lg" />
              </div>
              <div className={previewStyles.row}>
                <Skeleton className="size-9 rounded-xl" />
                <div className={previewStyles.rowCopy}>
                  <Skeleton className="h-3 w-36 max-w-full" />
                  <Skeleton className="h-2.5 w-24" />
                </div>
                <Skeleton className="size-6 rounded-lg" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export function AdminCatalogView({
  catalog,
  displayName,
  userId,
  supabaseUrl,
  publishableKey,
}: {
  catalog: CatalogData
  displayName?: string
  userId: string
  supabaseUrl: string
  publishableKey: string
}) {
  return (
    <CatalogFrame
      displayName={displayName}
      userId={userId}
      supabaseUrl={supabaseUrl}
      publishableKey={publishableKey}
      admin
    >
      <section className="catalog-section" aria-labelledby="catalog-manager-title">
        <div className="catalog-section__heading">
          <div>
            <p className="catalog-section__eyebrow">GERENCIAR</p>
            <h2 id="catalog-manager-title">Adicionar ao catálogo</h2>
          </div>
          <a href="#catalog-groups-title" className="catalog-text-link">
            Ver catálogo
          </a>
        </div>
        <CatalogManager groups={catalog.groups} available={catalog.available} />
      </section>
      <AdminSkeletonPreview />
      <CatalogGroups catalog={catalog} />
    </CatalogFrame>
  )
}
