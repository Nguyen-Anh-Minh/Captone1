'use client';

import { useState, type ChangeEvent, type ReactNode } from 'react';
import {
  AlertTriangle, BookOpen, Check, ChevronRight, Copy, Download, GitBranch, History, Inbox, Layers, Link2, Pencil, Plus, Trash2, Upload, X,
} from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScInput, ScSelect, ScTextarea } from '@/components/sc/field';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/format';
import {
  downloadExport, useAudit, useDuplicates, useImport, useIndustryTree, useKnowledgeOverview, useKnowledgeWrite, useKRelations,
  useKSkills, useNodeSkills, useProposals,
} from '../api/knowledge-api';
import {
  NODE_KIND_LABEL, RELATION_LABEL, SKILL_CATEGORIES, SOURCE_LABEL, type ImportReport, type KnowledgeOverview, type KProposal, type KSkill,
  type NodeKind, type RelationType, type TreeNode,
} from '../types';

type Tab = 'overview' | 'tree' | 'skills' | 'relations' | 'review' | 'quality';
const TABS: { key: Tab; label: string; icon: ReactNode }[] = [
  { key: 'overview', label: 'Tổng quan ngành', icon: <Layers className="h-4 w-4" /> },
  { key: 'tree', label: 'Cây ngành nghề', icon: <GitBranch className="h-4 w-4" /> },
  { key: 'skills', label: 'Kỹ năng & tên gọi', icon: <BookOpen className="h-4 w-4" /> },
  { key: 'relations', label: 'Quan hệ kỹ năng', icon: <Link2 className="h-4 w-4" /> },
  { key: 'review', label: 'Duyệt & đề xuất', icon: <Inbox className="h-4 w-4" /> },
  { key: 'quality', label: 'Trùng lặp & lịch sử', icon: <History className="h-4 w-4" /> },
];

/**
 * Admin "Quản lý tri thức nghề nghiệp" (MASTER PROMPT ADDENDUM §14). Industries, the career tree, skills and their
 * other names, relations, review of AI-written rows, unknown-term proposals, duplicates, import / export and history.
 * Matching, search and the learning roadmap read the same data: nothing here needs a code change to take effect.
 */
export function KnowledgeAdmin() {
  const [tab, setTab] = useState<Tab>('overview');
  const overview = useKnowledgeOverview();
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold text-sc-primary">Quản lý tri thức nghề nghiệp</h1>
          <p className="mt-1 text-[14px] text-sc-muted">Ngành → lĩnh vực → chuyên ngành → vị trí → kỹ năng → tên gọi khác. Thay đổi có hiệu lực cho matching trong khoảng 5 phút.</p>
        </div>
        <ExportImport />
      </div>
      <div role="tablist" className="flex gap-1 overflow-x-auto rounded-2xl border border-sc-line bg-white p-1">
        {TABS.map((t) => (
          <button key={t.key} role="tab" type="button" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
            className={cn('inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold transition-colors',
              tab === t.key ? 'bg-sc-primary text-white' : 'text-sc-primary hover:bg-sc-surface/60')}>
            {t.icon}{t.label}
            {t.key === 'review' && overview.data && (overview.data.pendingProposals > 0) && (
              <span className="rounded-full bg-sc-danger-text px-1.5 text-[11px] text-white">{overview.data.pendingProposals}</span>
            )}
          </button>
        ))}
      </div>
      {overview.isPending ? <LoadingSkeleton rows={4} className="[&>div]:h-16" />
        : overview.isError ? <ErrorState message={overview.error.message} onRetry={() => overview.refetch()} />
          : (
            <div key={tab} className="animate-fade-up">
              {tab === 'overview' && <OverviewTab data={overview.data} />}
              {tab === 'tree' && <TreeTab data={overview.data} />}
              {tab === 'skills' && <SkillsTab data={overview.data} />}
              {tab === 'relations' && <RelationsTab />}
              {tab === 'review' && <ReviewTab data={overview.data} />}
              {tab === 'quality' && <QualityTab />}
            </div>
          )}
    </div>
  );
}

// ----- overview -----------------------------------------------------------------------------------------------------

function OverviewTab({ data }: { data: KnowledgeOverview }) {
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const update = useKnowledgeWrite<{ id: number; requiresContentReview?: boolean; isActive?: boolean }>('PATCH', (b) => `/industries/${b.id}`, ({ id: _id, ...rest }) => rest);
  const setField = useKnowledgeWrite<{ field: string; industry: string }>('PUT', () => '/fields', (b) => b);
  return (
    <div className="space-y-5">
      <ScCard className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-sc-line px-4 py-3">
          <h2 className="text-[16px] font-bold text-sc-primary">Ngành nghề ({data.industries.length})</h2>
          <ScButton className="h-9 px-3 text-[13px]" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>Thêm ngành</ScButton>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-[13px]">
            <thead className="bg-sc-page text-[12px] text-sc-muted">
              <tr>
                <th className="px-4 py-2.5">Ngành</th><th className="px-3">Tin đang mở</th><th className="px-3">Kỹ năng</th><th className="px-3">Tên gọi khác</th>
                <th className="px-3">Quan hệ</th><th className="px-3">Nút cây</th><th className="px-3">Bộ câu dùng / chờ duyệt</th><th className="px-3">Duyệt nội dung AI</th><th className="px-3">Hoạt động</th>
              </tr>
            </thead>
            <tbody>
              {data.industries.map((i) => {
                const thin = i.openJobs > 0 && (i.skills < 15 || i.nodes < 5);
                return (
                  <tr key={i.id} className="border-t border-sc-line">
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-sc-ink">{i.name}</p>
                      <p className="text-[12px] text-sc-muted">{i.nameEn}</p>
                      {thin && <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-sc-match-text"><AlertTriangle className="h-3 w-3" />Dữ liệu tri thức còn mỏng</p>}
                      {i.openJobs === 0 && <p className="mt-0.5 text-[11px] text-sc-muted">Chưa có tin tuyển dụng</p>}
                    </td>
                    <td className="px-3">{i.openJobs}</td><td className="px-3">{i.skills}</td><td className="px-3">{i.aliases}</td>
                    <td className="px-3">{i.relations}</td><td className="px-3">{i.nodes}</td>
                    <td className="px-3">{i.activeBanks} / <span className={i.banksAwaitingReview ? 'font-semibold text-sc-match-text' : ''}>{i.banksAwaitingReview}</span></td>
                    <td className="px-3">
                      <Toggle on={i.requiresContentReview} label={`Duyệt nội dung AI ngành ${i.name}`}
                        onChange={(v) => update.mutate({ id: i.id, requiresContentReview: v }, { onError: (e) => toast(e.message, 'danger') })} />
                    </td>
                    <td className="px-3">
                      <Toggle on={i.isActive} label={`Kích hoạt ngành ${i.name}`}
                        onChange={(v) => update.mutate({ id: i.id, isActive: v }, { onError: (e) => toast(e.message, 'danger') })} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </ScCard>

      <ScCard className="p-4">
        <h2 className="text-[16px] font-bold text-sc-primary">Ngành nghề của tin tuyển dụng chưa được phân loại ({data.unclassifiedFields.length})</h2>
        <p className="mt-0.5 text-[13px] text-sc-muted">HR có thể gõ ngành tự do. Gắn mỗi giá trị vào một ngành để matching, tìm kiếm và lộ trình hiểu đúng. Không có dữ liệu nào bị xoá.</p>
        {data.unclassifiedFields.length === 0 ? <p className="mt-3 text-[13px] text-sc-success-text">Mọi tin đều đã thuộc một ngành.</p> : (
          <ul className="mt-3 divide-y divide-sc-line rounded-xl border border-sc-line">
            {data.unclassifiedFields.map((f) => (
              <li key={f.field} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <span className="text-[14px] text-sc-ink">“{f.field}” <span className="text-sc-muted">· {f.jobs} tin</span></span>
                <ScSelect aria-label={`Ngành cho ${f.field}`} defaultValue="" className="h-9 w-[260px]"
                  onChange={(e) => e.target.value && setField.mutate({ field: f.field, industry: e.target.value }, {
                    onSuccess: () => toast(`Đã gắn “${f.field}” vào ${e.target.value}.`, 'success'), onError: (er) => toast(er.message, 'danger'),
                  })}>
                  <option value="">Chọn ngành…</option>
                  {data.industries.map((i) => <option key={i.id} value={i.name}>{i.name}</option>)}
                </ScSelect>
              </li>
            ))}
          </ul>
        )}
      </ScCard>
      {creating && <IndustryDialog onClose={() => setCreating(false)} />}
    </div>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={cn('relative h-5 w-9 rounded-full transition-colors', on ? 'bg-sc-primary' : 'bg-sc-line')}>
      <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all', on ? 'left-[18px]' : 'left-0.5')} />
    </button>
  );
}

function IndustryDialog({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [review, setReview] = useState(false);
  const create = useKnowledgeWrite<{ name: string; nameEn: string; requiresContentReview: boolean }>('POST', () => '/industries', (b) => b);
  return (
    <Dialog open onClose={onClose} title="Thêm ngành nghề" description="Sau khi thêm, tạo cây lĩnh vực và kỹ năng ở tab “Cây ngành nghề”."
      footer={<>
        <ScButton variant="outline" className="h-9 px-4" onClick={onClose}>Huỷ</ScButton>
        <ScButton className="h-9 px-4" disabled={name.trim().length < 2 || create.isPending}
          onClick={() => create.mutate({ name: name.trim(), nameEn: nameEn.trim(), requiresContentReview: review }, {
            onSuccess: () => { toast('Đã thêm ngành.', 'success'); onClose(); }, onError: (e) => toast(e.message, 'danger'),
          })}>Thêm</ScButton>
      </>}>
      <div className="space-y-3">
        <ScInput aria-label="Tên ngành" placeholder="VD: Nông nghiệp - Thực phẩm" value={name} maxLength={64} onChange={(e) => setName(e.target.value)} />
        <ScInput aria-label="Tên tiếng Anh" placeholder="VD: Agriculture & Food" value={nameEn} maxLength={100} onChange={(e) => setNameEn(e.target.value)} />
        <label className="flex items-center gap-2 text-[13px] text-sc-ink">
          <input type="checkbox" checked={review} onChange={(e) => setReview(e.target.checked)} className="h-4 w-4 accent-sc-primary" />
          Nội dung AI (bộ câu hỏi) của ngành này phải được duyệt trước khi dùng
        </label>
      </div>
    </Dialog>
  );
}

// ----- tree ---------------------------------------------------------------------------------------------------------

function TreeTab({ data }: { data: KnowledgeOverview }) {
  const [industryId, setIndustryId] = useState<number>(data.industries[0]?.id ?? 0);
  const tree = useIndustryTree(industryId || null);
  const [selected, setSelected] = useState<TreeNode | null>(null);
  const [editing, setEditing] = useState<{ node?: TreeNode; parent?: TreeNode | null } | null>(null);
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <ScCard className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ScSelect aria-label="Ngành" value={industryId} onChange={(e) => { setIndustryId(Number(e.target.value)); setSelected(null); }} className="h-9 w-[280px]">
            {data.industries.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.nodes})</option>)}
          </ScSelect>
          <ScButton className="h-9 px-3 text-[13px]" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setEditing({ parent: null })}>Thêm lĩnh vực</ScButton>
        </div>
        {tree.isPending ? <LoadingSkeleton rows={4} className="mt-3" />
          : tree.isError ? <ErrorState message={tree.error.message} onRetry={() => tree.refetch()} />
            : tree.data.length === 0 ? <EmptyState className="mt-3" icon={<GitBranch className="h-5 w-5" />} title="Ngành chưa có cây" description="Bắt đầu bằng một lĩnh vực chuyên môn." />
              : <ul className="mt-3 space-y-0.5">{tree.data.map((n) => <TreeRow key={n.id} node={n} depth={0} selected={selected?.id ?? null} onSelect={setSelected} />)}</ul>}
      </ScCard>
      <div className="space-y-4">
        {selected ? (
          <NodePanel key={selected.id} node={selected} onEdit={() => setEditing({ node: selected })} onAddChild={() => setEditing({ parent: selected })}
            onDeleted={() => setSelected(null)} />
        ) : <ScCard className="p-5 text-[13px] text-sc-muted">Chọn một nút để xem và gán kỹ năng.</ScCard>}
      </div>
      {editing && <NodeDialog industryId={industryId} node={editing.node} parent={editing.parent ?? null} onClose={() => setEditing(null)} />}
    </div>
  );
}

function TreeRow({ node, depth, selected, onSelect }: { node: TreeNode; depth: number; selected: number | null; onSelect: (n: TreeNode) => void }) {
  const [open, setOpen] = useState(depth < 1);
  return (
    <li>
      <div className={cn('flex items-center gap-1 rounded-lg py-1 pr-2', selected === node.id ? 'bg-sc-surface' : 'hover:bg-sc-page')} style={{ paddingLeft: depth * 18 + 4 }}>
        <button type="button" aria-label={open ? 'Thu gọn' : 'Mở rộng'} onClick={() => setOpen((v) => !v)} disabled={!node.children.length}
          className="flex h-6 w-6 items-center justify-center text-sc-muted disabled:opacity-0">
          <ChevronRight className={cn('h-4 w-4 transition-transform', open && 'rotate-90')} />
        </button>
        <button type="button" onClick={() => onSelect(node)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <span className={cn('truncate text-[14px]', node.kind === 'DOMAIN' ? 'font-bold text-sc-primary' : node.kind === 'JOB_ROLE' ? 'text-sc-muted' : 'font-semibold text-sc-ink', !node.isActive && 'line-through')}>{node.name}</span>
          <span className="shrink-0 text-[11px] text-sc-muted">{NODE_KIND_LABEL[node.kind]} · {node.skillCount} kỹ năng</span>
          {node.source === 'CURATED_AI' && !node.reviewedAt && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sc-match-text" title="AI soạn, chờ rà soát" />}
        </button>
      </div>
      {open && node.children.length > 0 && (
        <ul>{node.children.map((c) => <TreeRow key={c.id} node={c} depth={depth + 1} selected={selected} onSelect={onSelect} />)}</ul>
      )}
    </li>
  );
}

function NodePanel({ node, onEdit, onAddChild, onDeleted }: { node: TreeNode; onEdit: () => void; onAddChild: () => void; onDeleted: () => void }) {
  const toast = useToast();
  const skills = useNodeSkills(node.id);
  const [confirm, setConfirm] = useState(false);
  const [adding, setAdding] = useState('');
  const pick = useKSkills({ q: adding.trim() || undefined });
  const del = useKnowledgeWrite<number>('DELETE', (id) => `/nodes/${id}`);
  const setSkills = useKnowledgeWrite<number[]>('PUT', () => `/nodes/${node.id}/skills`, (ids) => ({ skillIds: ids }));
  const current = skills.data ?? [];
  const save = (ids: number[]) => setSkills.mutate(ids, { onError: (e) => toast(e.message, 'danger') });
  return (
    <ScCard className="space-y-3 p-5">
      <div>
        <p className="text-[12px] font-semibold uppercase text-sc-muted">{NODE_KIND_LABEL[node.kind]}</p>
        <h3 className="text-[18px] font-bold text-sc-ink">{node.name}</h3>
        {node.nameEn && <p className="text-[13px] text-sc-muted">{node.nameEn}</p>}
        {node.aliases.length > 0 && <p className="mt-1 text-[12px] text-sc-ink"><span className="text-sc-muted">Từ khoá tìm kiếm: </span>{node.aliases.join(', ')}</p>}
        <p className="mt-1 text-[12px] text-sc-muted">Nguồn: {SOURCE_LABEL[node.source]}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <ScButton variant="outline" className="h-8 px-3 text-[12px]" leftIcon={<Pencil className="h-3.5 w-3.5" />} onClick={onEdit}>Sửa</ScButton>
        {node.kind !== 'JOB_ROLE' && <ScButton variant="outline" className="h-8 px-3 text-[12px]" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={onAddChild}>Thêm cấp con</ScButton>}
        <ScButton variant="danger" className="h-8 px-3 text-[12px]" leftIcon={<Trash2 className="h-3.5 w-3.5" />} disabled={node.children.length > 0} onClick={() => setConfirm(true)}>Xoá</ScButton>
      </div>
      <div>
        <p className="text-[13px] font-semibold text-sc-ink">Kỹ năng của nút ({current.length})</p>
        <ul className="mt-1.5 flex flex-wrap gap-1.5">
          {current.map((s) => (
            <li key={s.id} className="inline-flex items-center gap-1 rounded-full border border-sc-line bg-white py-0.5 pl-2.5 pr-1 text-[12px]">
              {s.name}{s.industry === null && <span className="text-sc-muted"> · chung</span>}
              <button type="button" aria-label={`Bỏ ${s.name}`} onClick={() => save(current.filter((x) => x.id !== s.id).map((x) => x.id))} className="rounded-full p-0.5 text-sc-muted hover:bg-rose-50 hover:text-sc-danger-text"><X className="h-3 w-3" /></button>
            </li>
          ))}
        </ul>
        <div className="relative mt-2">
          <ScInput aria-label="Thêm kỹ năng vào nút" placeholder="Gõ để thêm kỹ năng…" value={adding} onChange={(e) => setAdding(e.target.value)} className="h-9" />
          {adding.trim().length >= 2 && (pick.data?.items.length ?? 0) > 0 && (
            <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-sc-line bg-white p-1 shadow-xl">
              {pick.data!.items.filter((s) => !current.some((c) => c.id === s.id)).slice(0, 8).map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => { save([...current.map((x) => x.id), s.id]); setAdding(''); }}
                    className="flex w-full justify-between rounded-lg px-3 py-1.5 text-left text-[13px] hover:bg-sc-page">
                    <span>{s.name}</span><span className="text-[11px] text-sc-muted">{s.industry ?? 'Mọi ngành'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <ConfirmDialog open={confirm} title={`Xoá nút “${node.name}”?`} message="Chỉ xoá nút và liên kết của nó; kỹ năng vẫn được giữ. Thao tác được ghi vào lịch sử."
        confirmLabel="Xoá" danger loading={del.isPending} onCancel={() => setConfirm(false)}
        onConfirm={() => del.mutate(node.id, { onSuccess: () => { setConfirm(false); onDeleted(); toast('Đã xoá nút.', 'success'); }, onError: (e) => toast(e.message, 'danger') })} />
    </ScCard>
  );
}

const CHILD_KIND: Record<NodeKind, NodeKind[]> = {
  DOMAIN: ['SPECIALIZATION', 'JOB_FAMILY', 'JOB_ROLE'], SPECIALIZATION: ['JOB_FAMILY', 'JOB_ROLE'], JOB_FAMILY: ['JOB_ROLE'], JOB_ROLE: [],
};

function NodeDialog({ industryId, node, parent, onClose }: { industryId: number; node?: TreeNode; parent: TreeNode | null; onClose: () => void }) {
  const toast = useToast();
  const kinds: NodeKind[] = node ? [node.kind] : parent ? CHILD_KIND[parent.kind] : ['DOMAIN'];
  const [kind, setKind] = useState<NodeKind>(node?.kind ?? kinds[0]);
  const [name, setName] = useState(node?.name ?? '');
  const [nameEn, setNameEn] = useState(node?.nameEn ?? '');
  const [aliases, setAliases] = useState((node?.aliases ?? []).join(', '));
  const [active, setActive] = useState(node?.isActive ?? true);
  const create = useKnowledgeWrite<Record<string, unknown>>('POST', () => '/nodes', (b) => b);
  const update = useKnowledgeWrite<Record<string, unknown>>('PATCH', () => `/nodes/${node?.id}`, (b) => b);
  const list = aliases.split(',').map((a) => a.trim()).filter(Boolean);
  function submit() {
    const done = { onSuccess: () => { toast('Đã lưu.', 'success'); onClose(); }, onError: (e: Error) => toast(e.message, 'danger') };
    if (node) update.mutate({ name: name.trim(), nameEn: nameEn.trim(), aliases: list, isActive: active }, done);
    else create.mutate({ industryId, parentId: parent?.id ?? null, kind, name: name.trim(), nameEn: nameEn.trim() || undefined, aliases: list }, done);
  }
  return (
    <Dialog open onClose={onClose} title={node ? 'Sửa nút' : parent ? `Thêm cấp con của “${parent.name}”` : 'Thêm lĩnh vực'}
      footer={<>
        <ScButton variant="outline" className="h-9 px-4" onClick={onClose}>Huỷ</ScButton>
        <ScButton className="h-9 px-4" disabled={name.trim().length < 2 || create.isPending || update.isPending} onClick={submit}>Lưu</ScButton>
      </>}>
      <div className="space-y-3">
        {!node && kinds.length > 1 && (
          <ScSelect aria-label="Cấp" value={kind} onChange={(e) => setKind(e.target.value as NodeKind)}>
            {kinds.map((k) => <option key={k} value={k}>{NODE_KIND_LABEL[k]}</option>)}
          </ScSelect>
        )}
        <ScInput aria-label="Tên" placeholder="Tên tiếng Việt" value={name} maxLength={150} onChange={(e) => setName(e.target.value)} />
        <ScInput aria-label="Tên tiếng Anh" placeholder="Tên tiếng Anh (không bắt buộc)" value={nameEn} maxLength={150} onChange={(e) => setNameEn(e.target.value)} />
        <ScTextarea aria-label="Từ khoá tìm kiếm" rows={2} placeholder="Tên gọi khác HR hay tìm, cách nhau bằng dấu phẩy" value={aliases} onChange={(e) => setAliases(e.target.value)} />
        {node && (
          <label className="flex items-center gap-2 text-[13px] text-sc-ink">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-sc-primary" /> Đang dùng
          </label>
        )}
      </div>
    </Dialog>
  );
}

// ----- skills -------------------------------------------------------------------------------------------------------

function SkillsTab({ data }: { data: KnowledgeOverview }) {
  const [q, setQ] = useState('');
  const [industry, setIndustry] = useState('');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const list = useKSkills({ q: q.trim() || undefined, industry: industry || undefined, filter: filter || undefined, page });
  const [editing, setEditing] = useState<KSkill | 'new' | null>(null);
  return (
    <ScCard className="p-4">
      <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_220px_220px_auto]">
        <ScInput aria-label="Tìm kỹ năng" placeholder="Tìm tên hoặc tên gọi khác…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <ScSelect aria-label="Ngành" value={industry} onChange={(e) => { setIndustry(e.target.value); setPage(1); }}>
          <option value="">Mọi ngành</option><option value="none">Dùng chung mọi ngành</option>
          {data.industries.map((i) => <option key={i.id} value={i.name}>{i.name}</option>)}
        </ScSelect>
        <ScSelect aria-label="Lọc" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }}>
          <option value="">Tất cả</option><option value="unreviewed">AI soạn, chờ rà soát</option>
          <option value="unclassified">Chưa thuộc nút nào</option><option value="inactive">Đã tắt</option>
        </ScSelect>
        <ScButton leftIcon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Thêm kỹ năng</ScButton>
      </div>
      {list.isPending ? <LoadingSkeleton rows={5} className="mt-3" /> : list.isError ? <ErrorState message={list.error.message} onRetry={() => list.refetch()} /> : (
        <>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[13px]">
              <thead className="bg-sc-page text-[12px] text-sc-muted">
                <tr><th className="px-3 py-2">Kỹ năng</th><th className="px-3">Ngành</th><th className="px-3">Tên gọi khác</th><th className="px-3">Thuộc nút</th><th className="px-3">Tin / quan hệ</th><th className="px-3">Nguồn</th><th /></tr>
              </thead>
              <tbody>
                {list.data.items.map((s) => (
                  <tr key={s.id} className={cn('border-t border-sc-line align-top', !s.isActive && 'opacity-50')}>
                    <td className="px-3 py-2 font-semibold text-sc-ink">{s.name}<span className="block text-[11px] font-normal text-sc-muted">{s.category}</span></td>
                    <td className="px-3 py-2">{s.industry ?? <span className="text-sc-muted">Mọi ngành</span>}</td>
                    <td className="max-w-[240px] px-3 py-2 text-[12px]">{s.aliases.map((a) => a.alias).join(', ') || '—'}</td>
                    <td className="max-w-[220px] px-3 py-2 text-[12px]">{s.nodes.map((n) => n.name).join(', ') || <span className="text-sc-match-text">Chưa phân loại</span>}</td>
                    <td className="px-3 py-2">{s.jobCount} / {s.relationCount}</td>
                    <td className="px-3 py-2 text-[12px]">{SOURCE_LABEL[s.source]}{s.source === 'CURATED_AI' && !s.reviewedAt ? ' ●' : ''}</td>
                    <td className="px-3 py-2 text-right"><ScButton variant="outline" className="h-8 px-2.5 text-[12px]" onClick={() => setEditing(s)}>Sửa</ScButton></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} total={list.data.total} size={list.data.size} onPage={setPage} />
        </>
      )}
      {editing && <SkillDialog skill={editing === 'new' ? null : editing} industries={data.industries.map((i) => i.name)} onClose={() => setEditing(null)} />}
    </ScCard>
  );
}

function Pager({ page, total, size, onPage }: { page: number; total: number; size: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <div className="mt-3 flex items-center justify-between text-[13px] text-sc-muted">
      <span>{total} mục</span>
      <span className="flex items-center gap-2">
        <ScButton variant="outline" className="h-8 px-3 text-[12px]" disabled={page <= 1} onClick={() => onPage(page - 1)}>Trước</ScButton>
        {page}/{pages}
        <ScButton variant="outline" className="h-8 px-3 text-[12px]" disabled={page >= pages} onClick={() => onPage(page + 1)}>Sau</ScButton>
      </span>
    </div>
  );
}

function SkillDialog({ skill, industries, onClose }: { skill: KSkill | null; industries: string[]; onClose: () => void }) {
  const toast = useToast();
  const [name, setName] = useState(skill?.name ?? '');
  const [category, setCategory] = useState(skill?.category ?? 'Domain');
  const [industry, setIndustry] = useState(skill?.industry ?? '');
  const [active, setActive] = useState(skill?.isActive ?? true);
  const [alias, setAlias] = useState('');
  const create = useKnowledgeWrite<Record<string, unknown>>('POST', () => '/skills', (b) => b);
  const update = useKnowledgeWrite<Record<string, unknown>>('PATCH', () => `/skills/${skill?.id}`, (b) => b);
  const addAlias = useKnowledgeWrite<string>('POST', () => `/skills/${skill?.id}/aliases`, (a) => ({ alias: a }));
  const delAlias = useKnowledgeWrite<number>('DELETE', (id) => `/aliases/${id}`);
  const err = (e: Error) => toast(e.message, 'danger');
  function submit() {
    const body = { name: name.trim(), category, industry: industry || null, ...(skill ? { isActive: active } : {}) };
    (skill ? update : create).mutate(body, { onSuccess: () => { toast('Đã lưu kỹ năng.', 'success'); onClose(); }, onError: err });
  }
  return (
    <Dialog open onClose={onClose} title={skill ? `Sửa “${skill.name}”` : 'Thêm kỹ năng'} maxWidth="xl"
      description="Tên kỹ năng và tên gọi khác không được trùng với kỹ năng khác (so sánh không dấu). Hai thuật ngữ cùng lĩnh vực nhưng khác nghĩa hãy tạo quan hệ, không thêm làm tên gọi khác."
      footer={<>
        <ScButton variant="outline" className="h-9 px-4" onClick={onClose}>Đóng</ScButton>
        <ScButton className="h-9 px-4" disabled={!name.trim() || create.isPending || update.isPending} onClick={submit}>Lưu</ScButton>
      </>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <ScInput aria-label="Tên kỹ năng" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Tên chuẩn" />
        <ScSelect aria-label="Loại" value={category} onChange={(e) => setCategory(e.target.value)}>{SKILL_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</ScSelect>
        <ScSelect aria-label="Ngành" value={industry} onChange={(e) => setIndustry(e.target.value)}>
          <option value="">Dùng chung mọi ngành</option>{industries.map((i) => <option key={i}>{i}</option>)}
        </ScSelect>
        {skill && (
          <label className="flex items-center gap-2 text-[13px] text-sc-ink">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-sc-primary" /> Đang dùng trong matching
          </label>
        )}
      </div>
      {skill && (
        <div className="mt-4">
          <p className="text-[13px] font-semibold text-sc-ink">Tên gọi khác (tiếng Việt có/không dấu đều được nhận diện tự động)</p>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {skill.aliases.map((a) => (
              <li key={a.id} className="inline-flex items-center gap-1 rounded-full border border-sc-line py-0.5 pl-2.5 pr-1 text-[12px]">
                {a.alias}
                <button type="button" aria-label={`Xoá ${a.alias}`} onClick={() => delAlias.mutate(a.id, { onSuccess: () => toast('Đã xoá tên gọi.', 'success'), onError: err })}
                  className="rounded-full p-0.5 text-sc-muted hover:text-sc-danger-text"><X className="h-3 w-3" /></button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <ScInput aria-label="Thêm tên gọi khác" value={alias} maxLength={120} onChange={(e) => setAlias(e.target.value)} placeholder="VD: accounts receivable" className="h-9" />
            <ScButton className="h-9 px-3 text-[13px]" disabled={!alias.trim()} onClick={() => addAlias.mutate(alias.trim(), { onSuccess: () => { setAlias(''); toast('Đã thêm tên gọi.', 'success'); }, onError: err })}>Thêm</ScButton>
          </div>
        </div>
      )}
    </Dialog>
  );
}

// ----- relations ----------------------------------------------------------------------------------------------------

function RelationsTab() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('');
  const list = useKRelations({ q: q.trim() || undefined, filter: filter || undefined });
  const del = useKnowledgeWrite<number>('DELETE', (id) => `/relations/${id}`);
  const upd = useKnowledgeWrite<{ id: number; weight: number }>('PATCH', (b) => `/relations/${b.id}`, (b) => ({ weight: b.weight }));
  const [creating, setCreating] = useState(false);
  return (
    <ScCard className="p-4">
      <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_240px_auto]">
        <ScInput aria-label="Tìm quan hệ" placeholder="Tìm theo tên kỹ năng…" value={q} onChange={(e) => setQ(e.target.value)} />
        <ScSelect aria-label="Lọc" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">Tất cả</option><option value="unreviewed">AI soạn, chờ rà soát</option><option value="cross-industry">Liên ngành</option>
        </ScSelect>
        <ScButton leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>Thêm quan hệ</ScButton>
      </div>
      <p className="mt-2 text-[12px] text-sc-muted">Quan hệ không bao giờ làm một kỹ năng “phù hợp”: liên quan/chuyển đổi chỉ là bằng chứng một phần, nền tảng chỉ dùng cho lộ trình học.</p>
      {list.isPending ? <LoadingSkeleton rows={5} className="mt-3" /> : list.isError ? <ErrorState message={list.error.message} onRetry={() => list.refetch()} /> : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead className="bg-sc-page text-[12px] text-sc-muted">
              <tr><th className="px-3 py-2">Kỹ năng</th><th className="px-3">Quan hệ</th><th className="px-3">Tới kỹ năng</th><th className="px-3">Độ mạnh</th><th className="px-3">Nguồn</th><th /></tr>
            </thead>
            <tbody>
              {list.data.map((r) => (
                <tr key={r.id} className="border-t border-sc-line">
                  <td className="px-3 py-2"><b>{r.fromName}</b><span className="block text-[11px] text-sc-muted">{r.fromIndustry ?? 'Mọi ngành'}</span></td>
                  <td className="px-3 py-2 text-[12px]">{RELATION_LABEL[r.relation]}{r.crossIndustry && <span className="ml-1 rounded bg-sc-info-bg px-1 text-[10px] text-sc-primary">liên ngành</span>}</td>
                  <td className="px-3 py-2"><b>{r.toName}</b><span className="block text-[11px] text-sc-muted">{r.toIndustry ?? 'Mọi ngành'}</span></td>
                  <td className="px-3 py-2">
                    <input type="number" min={0.05} max={1} step={0.05} defaultValue={r.weight} aria-label="Độ mạnh"
                      onBlur={(e) => { const w = Number(e.target.value); if (w !== r.weight && w >= 0.05 && w <= 1) upd.mutate({ id: r.id, weight: w }, { onError: (er) => toast(er.message, 'danger') }); }}
                      className="h-8 w-20 rounded-lg border border-sc-line px-2" />
                  </td>
                  <td className="px-3 py-2 text-[12px]">{SOURCE_LABEL[r.source]}{r.source === 'CURATED_AI' && !r.reviewedAt ? ' ●' : ''}</td>
                  <td className="px-3 py-2 text-right">
                    <button type="button" aria-label="Xoá quan hệ" onClick={() => del.mutate(r.id, { onSuccess: () => toast('Đã xoá quan hệ.', 'success'), onError: (e) => toast(e.message, 'danger') })}
                      className="rounded-lg p-1.5 text-sc-muted hover:bg-rose-50 hover:text-sc-danger-text"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {creating && <RelationDialog onClose={() => setCreating(false)} />}
    </ScCard>
  );
}

function SkillPicker({ label, value, onPick }: { label: string; value: { id: number; name: string } | null; onPick: (s: { id: number; name: string }) => void }) {
  const [q, setQ] = useState('');
  const list = useKSkills({ q: q.trim() || undefined });
  return (
    <div className="relative">
      <ScInput aria-label={label} placeholder={value ? value.name : label} value={q} onChange={(e) => setQ(e.target.value)} />
      {q.trim().length >= 2 && (list.data?.items.length ?? 0) > 0 && (
        <ul className="absolute z-30 mt-1 max-h-52 w-full overflow-auto rounded-xl border border-sc-line bg-white p-1 shadow-xl">
          {list.data!.items.slice(0, 8).map((s) => (
            <li key={s.id}><button type="button" onClick={() => { onPick(s); setQ(''); }} className="w-full rounded-lg px-3 py-1.5 text-left text-[13px] hover:bg-sc-page">{s.name} <span className="text-[11px] text-sc-muted">· {s.industry ?? 'mọi ngành'}</span></button></li>
          ))}
        </ul>
      )}
      {value && <p className="mt-1 text-[12px] text-sc-primary">Đã chọn: {value.name}</p>}
    </div>
  );
}

function RelationDialog({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const [a, setA] = useState<{ id: number; name: string } | null>(null);
  const [b, setB] = useState<{ id: number; name: string } | null>(null);
  const [relation, setRelation] = useState<RelationType>('SIMILAR');
  const [weight, setWeight] = useState(0.5);
  const create = useKnowledgeWrite<Record<string, unknown>>('POST', () => '/relations', (x) => x);
  return (
    <Dialog open onClose={onClose} title="Thêm quan hệ kỹ năng" footer={<>
      <ScButton variant="outline" className="h-9 px-4" onClick={onClose}>Huỷ</ScButton>
      <ScButton className="h-9 px-4" disabled={!a || !b || create.isPending}
        onClick={() => create.mutate({ skillId: a!.id, relatedSkillId: b!.id, relation, weight }, { onSuccess: () => { toast('Đã thêm quan hệ.', 'success'); onClose(); }, onError: (e) => toast(e.message, 'danger') })}>Thêm</ScButton>
    </>}>
      <div className="space-y-3">
        <SkillPicker label="Kỹ năng (ứng viên có)" value={a} onPick={setA} />
        <ScSelect aria-label="Loại quan hệ" value={relation} onChange={(e) => setRelation(e.target.value as RelationType)}>
          {(Object.keys(RELATION_LABEL) as RelationType[]).map((r) => <option key={r} value={r}>{RELATION_LABEL[r]}</option>)}
        </ScSelect>
        <SkillPicker label="Tới kỹ năng (tin yêu cầu)" value={b} onPick={setB} />
        <label className="flex items-center gap-2 text-[13px] text-sc-ink">Độ mạnh
          <input type="number" min={0.05} max={1} step={0.05} value={weight} onChange={(e) => setWeight(Number(e.target.value))} className="h-9 w-24 rounded-lg border border-sc-line px-2" />
        </label>
      </div>
    </Dialog>
  );
}

// ----- review & proposals -------------------------------------------------------------------------------------------

function ReviewTab({ data }: { data: KnowledgeOverview }) {
  const toast = useToast();
  const p = data.pendingReview;
  const skills = useKSkills({ filter: 'unreviewed' });
  const relations = useKRelations({ filter: 'unreviewed' });
  const review = useKnowledgeWrite<{ entity: string; ids: number[] }>('POST', () => '/review', (b) => b);
  const approveAll = (entity: 'skill' | 'relation', ids: number[]) => review.mutate({ entity, ids }, {
    onSuccess: () => toast(`Đã đánh dấu ${ids.length} mục là đã rà soát.`, 'success'), onError: (e) => toast(e.message, 'danger'),
  });
  return (
    <div className="space-y-5">
      <ScCard className="p-4">
        <h2 className="text-[16px] font-bold text-sc-primary">Dữ liệu AI soạn chờ rà soát</h2>
        <p className="mt-0.5 text-[13px] text-sc-muted">Đang được dùng ngay cho matching (theo quyết định của dự án); rà soát để xác nhận hoặc sửa. {p.skills} kỹ năng · {p.aliases} tên gọi · {p.relations} quan hệ · {p.nodes} nút cây · {p.unclassifiedSkills} kỹ năng chưa thuộc nút nào.</p>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <ReviewList title="Kỹ năng" items={(skills.data?.items ?? []).map((s) => ({ id: s.id, text: s.name, sub: `${s.industry ?? 'Mọi ngành'} · ${s.aliases.map((a) => a.alias).join(', ')}` }))}
            onApprove={(ids) => approveAll('skill', ids)} />
          <ReviewList title="Quan hệ" items={(relations.data ?? []).map((r) => ({ id: r.id, text: `${r.fromName} → ${r.toName}`, sub: `${RELATION_LABEL[r.relation]} · ${r.weight}` }))}
            onApprove={(ids) => approveAll('relation', ids)} />
        </div>
      </ScCard>
      <ProposalList industries={data.industries.map((i) => i.name)} />
      <ScCard className="flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="text-[13px] text-sc-ink">Ngân hàng câu hỏi do AI soạn của ngành cần duyệt (Y tế, Luật, Kế toán - Tài chính…) chỉ được dùng sau khi duyệt.</p>
        <ScButton variant="outline" href="/admin/assessment-banks">Mở trang duyệt bộ câu</ScButton>
      </ScCard>
    </div>
  );
}

function ReviewList({ title, items, onApprove }: { title: string; items: { id: number; text: string; sub: string }[]; onApprove: (ids: number[]) => void }) {
  const [picked, setPicked] = useState<number[]>([]);
  return (
    <div className="rounded-xl border border-sc-line">
      <div className="flex items-center justify-between border-b border-sc-line px-3 py-2">
        <p className="text-[14px] font-semibold text-sc-ink">{title} ({items.length})</p>
        <ScButton className="h-8 px-3 text-[12px]" leftIcon={<Check className="h-3.5 w-3.5" />} disabled={!items.length}
          onClick={() => { onApprove(picked.length ? picked : items.map((i) => i.id)); setPicked([]); }}>
          {picked.length ? `Duyệt ${picked.length} mục` : 'Duyệt tất cả đang hiện'}
        </ScButton>
      </div>
      <ul className="max-h-80 divide-y divide-sc-line overflow-auto">
        {items.map((i) => (
          <li key={i.id} className="flex items-start gap-2 px-3 py-2">
            <input type="checkbox" aria-label={`Chọn ${i.text}`} checked={picked.includes(i.id)} className="mt-1 h-4 w-4 accent-sc-primary"
              onChange={(e) => setPicked((p) => (e.target.checked ? [...p, i.id] : p.filter((x) => x !== i.id)))} />
            <span className="min-w-0"><span className="block text-[13px] font-semibold text-sc-ink">{i.text}</span><span className="block truncate text-[12px] text-sc-muted">{i.sub}</span></span>
          </li>
        ))}
        {items.length === 0 && <li className="px-3 py-4 text-center text-[13px] text-sc-muted">Không còn mục nào.</li>}
      </ul>
    </div>
  );
}

function ProposalList({ industries }: { industries: string[] }) {
  const toast = useToast();
  const list = useProposals('PENDING');
  const decide = useKnowledgeWrite<{ id: number } & Record<string, unknown>>('POST', (b) => `/proposals/${b.id}/decision`, ({ id: _id, ...rest }) => rest);
  const [industry, setIndustry] = useState<Record<number, string>>({});
  const act = (p: KProposal, body: Record<string, unknown>) => decide.mutate({ id: p.id, ...body }, {
    onSuccess: () => toast('Đã xử lý đề xuất.', 'success'), onError: (e) => toast(e.message, 'danger'),
  });
  return (
    <ScCard className="p-4">
      <h2 className="text-[16px] font-bold text-sc-primary">Thuật ngữ chưa nhận diện được ({list.data?.length ?? 0})</h2>
      <p className="mt-0.5 text-[13px] text-sc-muted">Thu từ phân tích mô tả công việc và tìm kiếm của HR. Hệ thống không tự tạo kỹ năng hay quan hệ khi chưa đủ cơ sở: Admin quyết định.</p>
      {list.isPending ? <LoadingSkeleton rows={3} className="mt-3" /> : list.isError ? <ErrorState message={list.error.message} /> : list.data.length === 0 ? (
        <p className="mt-3 text-[13px] text-sc-success-text">Không có đề xuất chờ xử lý.</p>
      ) : (
        <ul className="mt-3 divide-y divide-sc-line rounded-xl border border-sc-line">
          {list.data.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
              <div className="min-w-[220px] flex-1">
                <p className="text-[14px] font-semibold text-sc-ink">“{p.term}” <span className="text-[12px] font-normal text-sc-muted">· {p.occurrences} lần · {p.origin === 'HR_SEARCH' ? 'HR tìm kiếm' : p.origin === 'JD_ANALYSIS' ? 'Mô tả công việc' : p.origin}</span></p>
                {p.suggestedSkill && <p className="text-[12px] text-sc-muted">Gần nhất: <b className="text-sc-ink">{p.suggestedSkill}</b> ({p.suggestedIndustry ?? 'mọi ngành'})</p>}
              </div>
              {p.suggestedSkillId && (
                <ScButton variant="outline" className="h-8 px-2.5 text-[12px]" onClick={() => act(p, { decision: 'APPROVE_ALIAS', skillId: p.suggestedSkillId })}>
                  Là tên khác của “{p.suggestedSkill}”
                </ScButton>
              )}
              <ScSelect aria-label="Ngành cho kỹ năng mới" className="h-8 w-[200px] text-[12px]" value={industry[p.id] ?? ''} onChange={(e) => setIndustry((x) => ({ ...x, [p.id]: e.target.value }))}>
                <option value="">Mọi ngành</option>{industries.map((i) => <option key={i}>{i}</option>)}
              </ScSelect>
              <ScButton className="h-8 px-2.5 text-[12px]" onClick={() => act(p, {
                decision: 'APPROVE_SKILL', industry: industry[p.id] || null,
                ...(p.suggestedSkillId ? { relatedSkillId: p.suggestedSkillId, relation: 'SIMILAR', weight: 0.4 } : {}),
              })}>Tạo kỹ năng mới</ScButton>
              <button type="button" onClick={() => act(p, { decision: 'REJECT' })} className="text-[12px] font-semibold text-sc-danger-text hover:underline">Bỏ qua</button>
            </li>
          ))}
        </ul>
      )}
    </ScCard>
  );
}

// ----- duplicates & history -----------------------------------------------------------------------------------------

function QualityTab() {
  const [load, setLoad] = useState(false);
  const dups = useDuplicates(load);
  const [entity, setEntity] = useState('');
  const [page, setPage] = useState(1);
  const audit = useAudit({ entity: entity || undefined, page });
  return (
    <div className="space-y-5">
      <ScCard className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[16px] font-bold text-sc-primary">Kiểm tra trùng lặp</h2>
          <ScButton variant="outline" className="h-9 px-3 text-[13px]" leftIcon={<Copy className="h-4 w-4" />} onClick={() => { setLoad(true); void dups.refetch(); }}>Kiểm tra</ScButton>
        </div>
        <p className="mt-0.5 text-[13px] text-sc-muted">Hai kỹ năng có cùng tên/tên gọi (so không dấu) hoặc tên gần giống. Hệ thống không tự gộp.</p>
        {load && (dups.isPending ? <LoadingSkeleton rows={2} className="mt-3" /> : dups.isError ? <ErrorState message={dups.error.message} /> : dups.data.length === 0 ? (
          <p className="mt-3 text-[13px] text-sc-success-text">Không phát hiện trùng lặp.</p>
        ) : (
          <ul className="mt-3 divide-y divide-sc-line rounded-xl border border-sc-line text-[13px]">
            {dups.data.map((d) => (
              <li key={`${d.a.id}-${d.b.id}`} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                <span><b>{d.a.name}</b> ↔ <b>{d.b.name}</b></span>
                <span className="text-sc-muted">{d.reason === 'SAME_KEY' ? `trùng tên “${d.via}”` : `giống ${Math.round(d.similarity * 100)}%`}</span>
              </li>
            ))}
          </ul>
        ))}
      </ScCard>
      <ScCard className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[16px] font-bold text-sc-primary">Lịch sử thay đổi</h2>
          <ScSelect aria-label="Loại dữ liệu" value={entity} onChange={(e) => { setEntity(e.target.value); setPage(1); }} className="h-9 w-[220px]">
            <option value="">Tất cả</option><option value="industry">Ngành</option><option value="career_node">Nút cây</option><option value="skill">Kỹ năng</option>
            <option value="skill_alias">Tên gọi khác</option><option value="skill_relation">Quan hệ</option><option value="proposal">Đề xuất</option>
            <option value="job_field">Ngành của tin</option><option value="skill_rubric">Bộ câu hỏi</option><option value="import">Nhập dữ liệu</option>
          </ScSelect>
        </div>
        {audit.isPending ? <LoadingSkeleton rows={3} className="mt-3" /> : audit.isError ? <ErrorState message={audit.error.message} /> : (
          <>
            <ul className="mt-3 divide-y divide-sc-line rounded-xl border border-sc-line text-[13px]">
              {audit.data.map((a) => (
                <li key={a.id} className="px-3 py-2">
                  <p><b>{a.action}</b> · {a.entity} #{a.entityId} <span className="text-sc-muted">· {formatDateTime(a.createdAt)} · {a.actor ?? 'hệ thống'}</span></p>
                  <details><summary className="cursor-pointer text-[12px] text-sc-primary">Xem trước / sau</summary>
                    <pre className="mt-1 max-h-48 overflow-auto rounded-lg bg-sc-page p-2 text-[11px]">{JSON.stringify({ before: a.beforeData, after: a.afterData }, null, 1)}</pre>
                  </details>
                </li>
              ))}
              {audit.data.length === 0 && <li className="px-3 py-4 text-center text-sc-muted">Chưa có thay đổi.</li>}
            </ul>
            <div className="mt-2 flex justify-end gap-2">
              <ScButton variant="outline" className="h-8 px-3 text-[12px]" disabled={page <= 1} onClick={() => setPage(page - 1)}>Mới hơn</ScButton>
              <ScButton variant="outline" className="h-8 px-3 text-[12px]" disabled={audit.data.length < 50} onClick={() => setPage(page + 1)}>Cũ hơn</ScButton>
            </div>
          </>
        )}
      </ScCard>
    </div>
  );
}

// ----- import / export ----------------------------------------------------------------------------------------------

function ExportImport() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      <ScButton variant="outline" className="h-9 px-3 text-[13px]" leftIcon={<Download className="h-4 w-4" />}
        onClick={() => downloadExport('json').catch((e: Error) => toast(e.message, 'danger'))}>Xuất JSON</ScButton>
      <ScButton variant="outline" className="h-9 px-3 text-[13px]" leftIcon={<Download className="h-4 w-4" />}
        onClick={() => downloadExport('csv').catch((e: Error) => toast(e.message, 'danger'))}>Xuất CSV</ScButton>
      <ScButton className="h-9 px-3 text-[13px]" leftIcon={<Upload className="h-4 w-4" />} onClick={() => setOpen(true)}>Nhập dữ liệu</ScButton>
      {open && <ImportDialog onClose={() => setOpen(false)} />}
    </div>
  );
}

function ImportDialog({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const imp = useImport();
  const [text, setText] = useState('');
  const [format, setFormat] = useState<'json' | 'csv'>('csv');
  const [report, setReport] = useState<ImportReport | null>(null);
  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 2_000_000) { toast('Tệp quá lớn (tối đa 2 MB).', 'danger'); return; }
    setFormat(f.name.toLowerCase().endsWith('.json') ? 'json' : 'csv');
    void f.text().then(setText);
    setReport(null);
  }
  function run(dryRun: boolean) {
    let body: Parameters<typeof imp.mutate>[0];
    if (format === 'csv') body = { format, dryRun, csv: text };
    else {
      try {
        const j = JSON.parse(text) as { skills?: unknown[]; relations?: unknown[] };
        body = { format, dryRun, skills: (j.skills ?? []).map((s) => {
          const x = s as Record<string, unknown>;
          return { name: x.name, category: x.category, industry: x.industry ?? null, aliases: x.aliases ?? [], nodes: x.nodes ?? [] };
        }), relations: j.relations ?? [] };
      } catch { toast('JSON không hợp lệ.', 'danger'); return; }
    }
    imp.mutate(body, { onSuccess: (r) => { setReport(r); if (!r.dryRun) toast('Đã nhập dữ liệu.', 'success'); }, onError: (e) => toast(e.message, 'danger') });
  }
  return (
    <Dialog open onClose={onClose} title="Nhập kỹ năng và quan hệ" maxWidth="xl"
      description="CSV: cột name, category, industry, aliases (a|b), nodes (tên nút a|b). JSON: định dạng của “Xuất JSON”. Nhập chỉ thêm, không xoá hay đổi tên. Hãy “Kiểm tra trước” để xem thay đổi."
      footer={<>
        <ScButton variant="outline" className="h-9 px-4" onClick={onClose}>Đóng</ScButton>
        <ScButton variant="outline" className="h-9 px-4" disabled={!text || imp.isPending} onClick={() => run(true)}>Kiểm tra trước</ScButton>
        <ScButton className="h-9 px-4" disabled={!text || imp.isPending || !report?.dryRun} onClick={() => run(false)}>Nhập</ScButton>
      </>}>
      <input type="file" accept=".csv,.json,text/csv,application/json" onChange={onFile} className="text-[13px]" aria-label="Chọn tệp" />
      {text && <p className="mt-2 text-[12px] text-sc-muted">Định dạng: {format.toUpperCase()} · {text.length.toLocaleString('vi-VN')} ký tự</p>}
      {report && (
        <div className="mt-3 rounded-xl bg-sc-page p-3 text-[13px]">
          <p className="font-semibold text-sc-ink">{report.dryRun ? 'Nếu nhập sẽ:' : 'Đã nhập:'} {report.createdSkills} kỹ năng mới · {report.addedAliases} tên gọi · {report.linkedNodes} liên kết nút · {report.createdRelations} quan hệ</p>
          {report.conflicts.length > 0 && <ul className="mt-1 list-disc pl-5 text-sc-danger-text">{report.conflicts.slice(0, 20).map((c) => <li key={c}>{c}</li>)}</ul>}
          {report.unknownNodes.length > 0 && <p className="mt-1 text-sc-match-text">Nút chưa có: {report.unknownNodes.slice(0, 20).join(', ')}</p>}
        </div>
      )}
    </Dialog>
  );
}
