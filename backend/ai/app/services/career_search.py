"""Keyword search over the universal career taxonomy (MASTER PROMPT ADDENDUM §5, §6, §10).

Pure: built from rows of the read contract (v_ai_career_nodes, v_ai_skill_career_nodes, v_ai_skills, aliases,
relations). Nothing here names an industry or a skill: a new industry added by Admin works without code change.

Query → (a) skills it names (canonical name or alias, accents folded) and (b) career nodes it names (name, English
name, aliases; exact or all query words inside the node name). Candidates are then grouped:

  DIRECT        has a skill the query names, or a skill of a named node (or its sub-nodes) of that node's industry
  RELATED       has another skill of the same specialization, a skill of a sibling node (same parent = same
                professional domain), or a curated IMPLIES neighbour
  TRANSFERABLE  has a curated SIMILAR neighbour of a direct skill
  INSUFFICIENT  CV not read yet / no confident skill: never guessed into a group

Skills useful in every industry (sector NULL: Excel, Communication…) never make a candidate DIRECT or RELATED unless
the query names them: two people sharing Excel are not in the same profession (§16). A group is a search result,
not a verdict that the candidate meets a job's requirements (§10): ranking against a job stays OKF's job.
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field

GROUPS = ("DIRECT", "RELATED", "TRANSFERABLE", "INSUFFICIENT")


def fold(raw: str) -> str:
    s = unicodedata.normalize("NFKD", (raw or "").lower().replace("đ", "d").replace("Đ", "d"))
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = re.sub(r"[^a-z0-9+#. ]", " ", s)
    return re.sub(r"\s+", " ", s).strip().rstrip(" .")


@dataclass
class Node:
    id: int
    parent_id: int | None
    kind: str
    name: str
    industry: str
    keys: set[str] = field(default_factory=set)


@dataclass
class CareerIndex:
    nodes: dict[int, Node]
    node_skills: dict[int, set[int]]          # node id -> skill ids linked to it
    skill_names: dict[int, str]
    skill_sector: dict[int, str | None]
    skill_keys: dict[str, int]                # folded name/alias -> skill id
    implies: dict[int, set[int]]              # undirected IMPLIES neighbourhood
    similar: dict[int, set[int]]              # undirected SIMILAR neighbourhood

    @classmethod
    def build(cls, nodes: list[dict], links: list[dict], skills: list[dict], aliases: list[tuple[int, str]],
              relations: list[dict]) -> "CareerIndex":
        idx = cls({}, {}, {}, {}, {}, {}, {})
        for s in skills:
            sid = int(s["id"])
            idx.skill_names[sid] = s["canonical_name"]
            idx.skill_sector[sid] = s.get("sector")
            idx.skill_keys[fold(s["canonical_name"])] = sid
        for sid, alias in aliases:
            idx.skill_keys.setdefault(fold(alias), int(sid))
        for n in nodes:
            keys = {fold(n["name"]), fold(n.get("name_en") or "")}
            for a in _aliases(n.get("aliases")):
                keys.add(fold(a))
            keys.discard("")
            idx.nodes[int(n["id"])] = Node(int(n["id"]), n.get("parent_id") and int(n["parent_id"]), n["kind"], n["name"],
                                           n["industry"], keys)
        for link in links:
            idx.node_skills.setdefault(int(link["node_id"]), set()).add(int(link["skill_id"]))
        by_name = {v: k for k, v in idx.skill_names.items()}
        for r in relations:
            a, b = by_name.get(r["from"]), by_name.get(r["to"])
            if a is None or b is None:
                continue
            target = idx.implies if r["relation"] == "IMPLIES" else idx.similar if r["relation"] == "SIMILAR" else None
            if target is not None:
                target.setdefault(a, set()).add(b)
                target.setdefault(b, set()).add(a)
        return idx

    # ------------------------------------------------------------------------------------------------------------
    def resolve(self, query: str) -> tuple[set[int], set[int]]:
        """Skills and nodes the query names. Exact key first; else nodes whose key contains every query word."""
        key = fold(query)
        if not key:
            return set(), set()
        skills = {self.skill_keys[key]} if key in self.skill_keys else set()
        nodes = {n.id for n in self.nodes.values() if key in n.keys}
        if not nodes and not skills:
            words = set(key.split())
            if words:
                nodes = {n.id for n in self.nodes.values() if any(words <= set(k.split()) for k in n.keys)}
        return skills, nodes

    def _subtree(self, node_id: int) -> set[int]:
        out, stack = set(), [node_id]
        while stack:
            cur = stack.pop()
            out.add(cur)
            stack.extend(n.id for n in self.nodes.values() if n.parent_id == cur and n.id not in out)
        return out

    def _own(self, node_ids: set[int]) -> set[int]:
        """Skills of these nodes that belong to the node's own industry (cross-industry skills left out)."""
        out = set()
        for nid in node_ids:
            ind = self.nodes[nid].industry
            out |= {s for s in self.node_skills.get(nid, set()) if self.skill_sector.get(s) == ind}
        return out

    def expand(self, query: str) -> dict:
        named_skills, named_nodes = self.resolve(query)
        direct_nodes = set().union(*(self._subtree(n) for n in named_nodes)) if named_nodes else set()
        direct = set(named_skills) | self._own(direct_nodes)
        # Same professional domain: siblings of each named node (or, for a named skill, siblings of its nodes).
        anchor_nodes = set(named_nodes) | {nid for nid, ss in self.node_skills.items()
                                           if any(self.skill_sector.get(s) is not None for s in ss & named_skills)}
        sibling_nodes = set()
        for nid in anchor_nodes:
            parent = self.nodes[nid].parent_id if nid in self.nodes else None
            if parent is not None:
                for n in self.nodes.values():
                    if n.parent_id == parent and n.id != nid:
                        sibling_nodes |= self._subtree(n.id)
        # Same specialization: other skills of the nodes a named skill sits in. Only for a skill of an industry: Excel
        # sits in accounting, HR and marketing nodes, which does not make those professions related to each other.
        peer_nodes = {nid for nid, ss in self.node_skills.items()
                      if any(self.skill_sector.get(s) is not None for s in ss & named_skills)}
        related = (self._own(sibling_nodes | peer_nodes) | {x for s in direct for x in self.implies.get(s, set())
                                                            if self.skill_sector.get(x) is not None}) - direct
        transferable = {x for s in direct for x in self.similar.get(s, set())} - direct - related
        return {
            "skills": [self.skill_names[s] for s in sorted(named_skills)],
            "nodes": [{"name": self.nodes[n].name, "kind": self.nodes[n].kind, "industry": self.nodes[n].industry}
                      for n in sorted(named_nodes)],
            "direct": direct, "related": related, "transferable": transferable,
        }

    def classify(self, expansion: dict, candidate_skill_ids: set[int] | None) -> tuple[str, dict] | None:
        """Group of one candidate, or None when nothing links them to the query."""
        if not candidate_skill_ids:
            return "INSUFFICIENT", {"matched": [], "related": [], "transferable": []}
        names = lambda ids: sorted(self.skill_names[i] for i in ids)  # noqa: E731
        m, r, t = (candidate_skill_ids & expansion["direct"], candidate_skill_ids & expansion["related"],
                   candidate_skill_ids & expansion["transferable"])
        detail = {"matched": names(m), "related": names(r), "transferable": names(t)}
        if m:
            return "DIRECT", detail
        if r:
            return "RELATED", detail
        if t:
            return "TRANSFERABLE", detail
        return None


def _aliases(raw) -> list[str]:
    if raw is None:
        return []
    if isinstance(raw, list):
        return [str(x) for x in raw]
    import json
    try:
        val = json.loads(raw)
        return [str(x) for x in val] if isinstance(val, list) else []
    except (TypeError, ValueError):
        return []
