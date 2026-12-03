export interface AIProvider {
    generateResponse(
        prompt: string, 
        systemPrompt: string,
        signal?: AbortSignal
    ): Promise<string>
    getModelName(): string
}