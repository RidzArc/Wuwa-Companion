export interface KnowledgeChunk {
  id: string; // e.g. "character:1304#main-0" or "build:jinhsi-guided-build#main-0"
  chunk_id?: string;
  kind?: "entity" | "document";
  type?:
    | "character"
    | "banner"
    | "account"
    | "mechanic"
    // Types carried over from the private wuwa-knowledge bundle.
    | "build"
    | "weapon"
    | "echo"
    | "sonata_effect"
    | "patch";
  title: string;
  category:
    | "resonator-guide"
    | "banner-watch"
    | "account-resonator"
    | "game-mechanics"
    // KB-backed categories.
    | "build"
    | "weapon"
    | "echo"
    | "sonata-effect"
    | "patch";
  entityName: string;
  roleGbId?: string;
  aliases: string[];
  fact_class?: "official" | "datamined" | "community_verified" | "community_theorycraft";
  record_status?: "verified" | "draft" | "unverified" | "stub" | "deprecated";
  last_verified_version?: string;
  introduced_in?: string | null;
  path?: string;
  source: string;
  source_ids?: string[];
  related?: string[];
  content: string;
  tokensEstimate?: number;
}

export interface RetrievalResult {
  contextText: string;
  sources: string[];
  matchedEntities: string[];
  tokensEstimate: number;
}
