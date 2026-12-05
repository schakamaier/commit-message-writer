import * as vscode from "vscode";
import {
    getCompleteGitDiff
} from "./git"
import { OpenrouterProvider } from "./OpenrouterProvider";
import { loadSystemPrompt } from "./promptLoader";
import { buildSystemPrompt } from "./promptBuilder";
import { validateAPIKey } from "./apiClient";


export function activate(context: vscode.ExtensionContext) {
    
    const generateCommitCommand = vscode.commands.registerCommand(
        "commit-message-writer.generate",
        async () => {
            const gitExtension = vscode.extensions.getExtension<GitExtension>("vscode.git");
            const git = gitExtension?.exports.getAPI(1)
            if(!git) {
                vscode.window.showErrorMessage("Git Extension is not available.")
                return;
            }
            console.log("COMMIT INPUT: ", git.repositories[0].inputBox.value)
            const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
            if (!workspaceFolder) {
                vscode.window.showErrorMessage("No Workspace folder is open")
                return
            }
            const workspacePath: string = workspaceFolder.uri.fsPath;
            const repository = git.repositories.find(
                repo => repo.rootUri.fsPath === workspacePath
            ) 
            console.log("selected repository: ", repository?.rootUri.fsPath)
            if(! repository) {
                vscode.window.showErrorMessage("No matching git repository found.")
                return;
            }

            const config = vscode.workspace.getConfiguration("commit-message-writer")
            const model = config.get<string>("model")
            const useConventionalCommits = config.get<boolean>("useConventionalCommits")

            let systemPrompt: string;
            try {

                const basePrompt = await loadSystemPrompt(context.extensionUri.fsPath)
                systemPrompt = buildSystemPrompt(basePrompt, useConventionalCommits ?? false)
            } catch {
                vscode.window.showErrorMessage("Failed to load system prompt.");
                return;
            }
            let diff: string;


            if (!model?.trim()) {
                vscode.window.showErrorMessage("No AI model configurated")
                return;
            }

            const apiKey = await context.secrets.get("openrouter-api-key")
            if (!apiKey?.trim()) {
                vscode.window.showErrorMessage("No API key configurated! Please set your openrouter API key first! ")
                return
            }

            const provider = new OpenrouterProvider(apiKey.trim(), model.trim());

            try {
                diff = await getCompleteGitDiff(workspacePath);
                if (diff.trim().length === 0) {
                    vscode.window.showInformationMessage("No Git changes detected!")
                    return;
                }
            } catch (error) {
                console.log("Failed to retrieve git diff:\n" + error)
                vscode.window.showErrorMessage("Failed to retrieve Git Diff!")
                return;
            }
            await vscode.window.withProgress(
                {
                    location: vscode.ProgressLocation.Notification,
                    title: "Generating Commit Message",
                    cancellable: true
                },
                async (progress, token) => {
                    const userController = new AbortController()

                    const cancellationListener = token.onCancellationRequested(() => {
                        userController.abort()
                    })
                    try {
                        progress.report({
                            message: "Generating your commit..."
                        })
                        const response = await provider.generateResponse(diff, systemPrompt, userController.signal)
                        progress.report({
                            message: "Inserting your message"
                        })
                        repository.inputBox.value = response
                        vscode.window.showInformationMessage("Successfully generated response")
                    } catch (error){
                        if (error instanceof Error && error.name === "AbortError") {
                            vscode.window.showInformationMessage("Commit generation cancelled")
                            return;
                        }
                        if (error instanceof Error) {
                            vscode.window.showErrorMessage(`Failed to generate commit: ${error.message}`)
                        } else {
                            vscode.window.showErrorMessage("An unknown error occurred")
                        }
                    } finally {
                        cancellationListener.dispose()
                    }
                }
            )
        }
    );
    const setAPIKeyCommand = vscode.commands.registerCommand(
        "commit-message-writer.setOpenrouterAPIKey",
        async () => {
            const apiKey = await vscode.window.showInputBox({
                prompt: "Enter your API Key",
                password: true
            }) 
            if (!apiKey?.trim()) {
                return;
            }
            try {
                const apiKeyIsValid = await validateAPIKey(apiKey.trim())
                if(!apiKeyIsValid) {
                    vscode.window.showErrorMessage("Invalid API-Key!")
                    return
                }

            } catch(error) {
                if (error instanceof Error) {
                    vscode.window.showErrorMessage(`Error while validating API-Key: ${error.message}`)
                } else {
                    vscode.window.showErrorMessage("An unknown error occurred")
                }
                return
            }
            await context.secrets.store("openrouter-api-key", apiKey.trim())
            vscode.window.showInformationMessage("API-Key successfully saved")
        }
    );
    const removeAPIKeyCommand = vscode.commands.registerCommand(
        "commit-message-writer.removeAPIKey",
        async () => {
            try {
                const apiKey = await context.secrets.get("openrouter-api-key") 
                if (!apiKey) {
                    vscode.window.showInformationMessage("No API-Key configured!")
                    return;
                }
                await context.secrets.delete("openrouter-api-key")
                vscode.window.showInformationMessage("Successfully removed API-Key")
            } catch(error) {
                if(error instanceof Error) {
                    vscode.window.showErrorMessage(`Failed to remove API-Key: ${error.message}`)
                }
            }
        }
    )
    context.subscriptions.push(setAPIKeyCommand)
    context.subscriptions.push(generateCommitCommand)
    context.subscriptions.push(removeAPIKeyCommand)
}

export function deactivate() {}