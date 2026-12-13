import { createMemoryHistory } from '@tanstack/react-router'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { createLoginQueryClient, createLoginRouter, LoginApp } from '@/App'
import { verifiedFile, type StudioJob } from '@/lib/studio'

const id = 'a'.repeat(32)
const grant = { sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', bytes: 3 }
const job: StudioJob = { project: 'studio', status: 'succeeded', job_id: id, created_at: 1700000000, base_version: null,
  compute_ms: null, error: null, artifacts: { 'scene.glb': grant, 'plan.png': grant, 'perspective.png': grant } }
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

function portal() {
  window.localStorage.setItem('uyi-l', 'en')
  const router = createLoginRouter(createMemoryHistory({ initialEntries: ['/creator'] }))
  render(<LoginApp queryClient={createLoginQueryClient()} router={router}/>)
}

it('shows job history, failure details and staging-only integrations without revealing a key', async () => {
  const user = userEvent.setup()
  const account = { keyId: 'sample', providers: [], balances: [], hasKey: true }
  vi.stubGlobal('fetch', vi.fn(async (path: string, options: RequestInit) => {
    if (path === '/api/creator/account') return Response.json(account, {headers: {
      'X-UYi-API-Origin': 'https://api-staging.uyi.live', 'X-UYi-Studio': '1',
    }})
    expect(options.headers).toEqual({ 'X-UYi-Studio': '1' })
    if (path === '/api/creator/studio/jobs') return Response.json({
      jobs: [{...job, project:'other', status:'failed', error:'timeout', job_id:'c'.repeat(32), artifacts:{}},
        {...job, job_id:'b'.repeat(32), base_version:id, compute_ms:2300}, job],
      storage_bytes: 1048576, compute_ms: 2300,
    })
    expect(path).toMatch(/^\/api\/creator\/studio\/artifacts\/[ab]{32}\/perspective.png$/)
    return new Response('wrong file')
  }))
  portal()
  expect(await screen.findByText(/The build timed out/)).toBeVisible()
  expect(screen.getByText('1.00 MiB')).toBeVisible()
  await user.selectOptions(screen.getByLabelText('Project'), 'studio')
  expect(screen.getByText('Based on v1')).toBeVisible()
  await user.selectOptions(screen.getByLabelText('Versions & jobs'), id)
  expect(screen.getByText(/Not recorded/)).toBeVisible()
  expect(screen.queryByText('Based on v1')).toBeNull()
  await user.click(screen.getByText('Connect to Creator Studio'))
  await user.click(screen.getByText('Codex'))
  expect(screen.getByText(/bearer_token_env_var/)).toHaveTextContent('UYI_CREATOR_KEY')
  await user.click(screen.getByText('Claude Code'))
  expect(screen.getByText(/mcpServers/)).toHaveTextContent('Bearer ${UYI_CREATOR_KEY}')
  expect(JSON.stringify(vi.mocked(fetch).mock.calls)).not.toContain('/api/creator/key')
})

it('checks both digest and byte count before opening a file', async () => {
  const original = await import('node:crypto')
  vi.stubGlobal('crypto', original.webcrypto)
  vi.stubGlobal('fetch', vi.fn(async () => new Response('abc')))
  const file = await verifiedFile(job, 'scene.glb')
  expect(file.size).toBe(3)
  for (const bad of [{ ...grant, bytes: 4 }, { ...grant, sha256: '0'.repeat(64) }]) {
    await expect(verifiedFile({...job, artifacts:{'scene.glb':bad}}, 'scene.glb')).rejects.toThrow('corrupt')
  }
  await expect(verifiedFile(job, '../scene.glb')).rejects.toThrow('invalid_file')
})
