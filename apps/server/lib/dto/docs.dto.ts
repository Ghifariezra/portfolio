export interface PublicDoc {
    /** Path file di repo, mis. "docs/api.md" */
    path: string;
    blobUrl: string;
    content: string;
}

/** Response GET /projects/:repo/docs. */
export interface PublicDocs {
    files: PublicDoc[];
}
