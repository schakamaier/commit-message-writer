import assert from "node:assert/strict";
import {describe, it} from "mocha";
import { getUntrackedFiles } from "../src/git";
import { mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFile } from "node:child_process";
import { mkdir, writeFile, rm } from "node:fs/promises";
import { dir, error } from "node:console";
import { stderr, stdout } from "node:process";
import { promisify } from "node:util";
import { RmOptions } from "node:fs";

describe("getUntrackedFiles", async () => {
    const directory = await mkdtemp(join(tmpdir(), "git-test-"))
    const execFileAsync = promisify(execFile)

    it("should return untracked files", async () => {

        try {
            await execFileAsync('git', ['init'], {cwd: directory});
            await writeFile(join(directory, "example.txt"), "hello world")
    
            assert.deepStrictEqual(await getUntrackedFiles(directory), ["example.txt"])

        } finally {
            await rm(directory, {force: true, recursive: true})
        }
    }),
    it("should return multiple untracked files", async () => {

        const testFiles = ["example.txt", "index.html", "styles.css"]
        try {
            await execFileAsync('git', ['init'], {cwd: directory})
            for(const testfile of testFiles) {
                await writeFile(join(directory, testfile), "hello world")
            }

            assert.deepStrictEqual(await getUntrackedFiles(directory), ["example.txt", "index.html", "styles.css"])
        } finally {
            await rm(directory, {force: true, recursive: true})
        }
    }),
    it("should return an empty array when no untracked file exist", async () => {
 

        try {
            await execFileAsync('git', ['init'], {cwd: directory})
            assert.deepStrictEqual(await getUntrackedFiles(directory), [])
        } finally {
            await rm(directory, {force: true, recursive: true})
        }
    }),
    it("should ignore files listed in .gitignore", async () => {
 

        try {
            await execFileAsync('git', ['init'], {cwd: directory})
            await writeFile(join(directory, ".gitignore"), "ignored-file.txt")
            await writeFile(join(directory, "ignored-file.txt"), "hello world")

            assert.deepStrictEqual(await getUntrackedFiles(directory), [".gitignore"])
        } finally {
            await rm(directory, {force: true, recursive: true})
        }
    }),
    it("should reject when the directory is not a Git repository", async () => {

        try {
            await writeFile(join(directory, "example.txt"), "hello world")
    
            await assert.rejects(getUntrackedFiles(directory))

        } finally {
            await rm(directory, {force: true, recursive: true})
        }
    })
})