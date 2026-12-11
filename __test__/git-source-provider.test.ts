import * as core from '@actions/core'
import {IGitCommandManager} from '../lib/git-command-manager'
import {fetchRepository} from '../lib/git-source-provider'
import {IGitSourceSettings} from '../lib/git-source-settings'

const commit = '1111111111111111111111111111111111111111'

let git: IGitCommandManager & {[key: string]: any}
let settings: IGitSourceSettings
let remoteBranchCommit: string

describe('fetchRepository tests', () => {
  beforeEach(() => {
    jest.spyOn(core, 'warning').mockImplementation(jest.fn())
    remoteBranchCommit = commit
    git = {
      fetch: jest.fn(),
      remoteRefs: jest.fn(async (refs: string[]) => refs),
      branchExists: jest.fn(async () => true),
      revParse: jest.fn(async () => remoteBranchCommit)
    } as any
    settings = {
      authToken: 'some auth token',
      clean: true,
      commit: commit,
      filter: undefined,
      // input-helper leaves it unset when sparse-checkout is empty
      sparseCheckout: undefined as unknown as string[],
      sparseCheckoutConeMode: true,
      fetchDepth: 0,
      fetchTags: false,
      fetchRefs: [],
      showProgress: true,
      lfs: false,
      submodules: false,
      nestedSubmodules: false,
      persistCredentials: true,
      ref: 'refs/heads/main',
      repositoryName: 'my-repo',
      repositoryOwner: 'my-org',
      repositoryPath: '',
      sshKey: '',
      sshKnownHosts: '',
      sshStrict: true,
      sshUser: '',
      workflowOrganizationId: 123456,
      setSafeDirectory: true,
      githubServerUrl: undefined
    }
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('fetches only the ref when fetch-refs equals the ref', async () => {
    settings.fetchRefs = ['refs/heads/main']

    await fetchRepository(git, settings)

    expect(git.remoteRefs).not.toHaveBeenCalled()
    expect(git.fetch).toHaveBeenCalledTimes(1)
    expect(git.fetch).toHaveBeenCalledWith(
      [`+${commit}:refs/remotes/origin/main`],
      {}
    )
  })

  it('adds the tags refspec when fetch-refs equals the ref and fetch-tags is set', async () => {
    settings.fetchRefs = ['refs/heads/main']
    settings.fetchTags = true

    await fetchRepository(git, settings)

    expect(git.fetch).toHaveBeenCalledTimes(1)
    expect(git.fetch).toHaveBeenCalledWith(
      ['+refs/tags/*:refs/tags/*', `+${commit}:refs/remotes/origin/main`],
      {}
    )
  })

  it('fails instead of fetching every branch when the ref moved and fetch-refs equals the ref', async () => {
    settings.fetchRefs = ['refs/heads/main']
    remoteBranchCommit = '2222222222222222222222222222222222222222'

    await expect(fetchRepository(git, settings)).rejects.toThrow(
      `The ref 'refs/heads/main' does not point to the expected commit '${commit}'`
    )
    expect(git.fetch).toHaveBeenCalledTimes(1)
  })

  it('fetches the ref and the extra refs the remote has', async () => {
    settings.ref = 'refs/pull/1/merge'
    settings.fetchRefs = [
      'refs/heads/main',
      'refs/heads/deleted',
      'refs/pull/1/merge'
    ]
    git.remoteRefs = jest.fn(async () => ['refs/heads/main'])

    await fetchRepository(git, settings)

    expect(git.remoteRefs).toHaveBeenCalledWith([
      'refs/heads/main',
      'refs/heads/deleted'
    ])
    expect(core.warning).toHaveBeenCalledWith(
      "Skipping fetch-refs entry 'refs/heads/deleted': the remote has no such ref."
    )
    expect(git.fetch).toHaveBeenCalledTimes(1)
    expect(git.fetch).toHaveBeenCalledWith(
      [
        `+${commit}:refs/remotes/pull/1/merge`,
        '+refs/heads/main:refs/remotes/origin/main'
      ],
      {}
    )
  })

  it('fetches every branch and tag without fetch-refs', async () => {
    await fetchRepository(git, settings)

    expect(git.fetch).toHaveBeenCalledTimes(1)
    expect(git.fetch).toHaveBeenCalledWith(
      ['+refs/heads/*:refs/remotes/origin/*', '+refs/tags/*:refs/tags/*'],
      {}
    )
  })
})
