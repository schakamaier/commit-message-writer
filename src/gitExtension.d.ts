interface GitExtension {
    getAPI(version: 1): GitAPI
}

interface GitAPI {
    repositories: GitRepository[]
}

interface GitRepository {
    rootUri: {
        fsPath: string
    },
    inputBox: {
        value: string
    }
}