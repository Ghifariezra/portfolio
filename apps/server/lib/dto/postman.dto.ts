export interface PostmanKeyValue {
    key: string;
    value: string;
}

export interface PostmanRequestNode {
    kind: "request";
    name: string;
    method: string;
    url: string;
    description?: string;
    headers: PostmanKeyValue[];
    body?: { lang: string; code: string };
    tests?: string;
    prerequest?: string;
}

export interface PostmanFolderNode {
    kind: "folder";
    name: string;
    description?: string;
    items: PostmanNode[];
    requestCount: number;
}

export type PostmanNode = PostmanRequestNode | PostmanFolderNode;

export interface PostmanCollection {
    name: string;
    description?: string;
    variables: PostmanKeyValue[];
    items: PostmanNode[];
    requestCount: number;
}

/** Response GET /projects/:repo/postman. */
export interface PublicPostman {
    /** Path file di repo, mis. "postman/API.postman_collection.json" */
    path: string;
    blobUrl: string;
    collection: PostmanCollection;
}
