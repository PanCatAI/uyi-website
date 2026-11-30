import { createMemoryHistory } from '@tanstack/react-router'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { createLoginQueryClient, createLoginRouter, LoginApp } from '@/App'

afterEach(() => vi.unstubAllGlobals())

it('issues a key once, switches examples, and revokes without resetting the balance', async () => {
  const user = userEvent.setup()
  const account = { keyId: 'sample', providers: ['meshy', 'tripo', 'marble'], allowance: 120,
    balances: [{ provider:'meshy', allowance:999, consumed:0, reserved:0, remaining:999, unit:'credits' },
      { provider:'tripo_character', allowance:1200, consumed:100, reserved:20, remaining:1080, unit:'credits' },
      { provider:'tripo', allowance:80, consumed:10.25, reserved:4, remaining:65.75, unit:'credits' }], consumed: 24, reserved: 2, remaining: 94, hasKey: false, revision: 1, unit: 'job' }
  vi.stubGlobal('fetch', vi.fn(async (path: string, options: RequestInit) => {
    const headers = { 'X-UYi-API-Origin': 'https://api.example' }
    if (path === '/api/creator/account') return Response.json(account, { headers })
    expect(path).toBe('/api/creator/key')
    expect(JSON.parse(String(options.body))).toEqual({ revision: account.revision })
    account.revision++
    account.hasKey = options.method === 'POST'
    return Response.json(account.hasKey ? { secret: 'example-only', account } : account, { headers })
  }))
  window.localStorage.setItem('uyi-l', 'en')
  const router = createLoginRouter(createMemoryHistory({ initialEntries: ['/creator'] }))
  render(<LoginApp queryClient={createLoginQueryClient()} router={router}/>)
  await user.click(await screen.findByRole('button', { name: 'Create key' }))
  expect(await screen.findByDisplayValue('example-only')).toBeVisible()
  await user.click(screen.getByText('I’ve saved my key'))
  expect(screen.queryByDisplayValue('example-only')).toBeNull()
  expect(screen.getAllByText('999')).toHaveLength(2)
  await user.click(screen.getByRole('button', { name: 'Meshy' }))
  const sample = screen.getByText(/curl -X POST/).textContent!
  expect(sample).toContain('/openapi/v2/text-to-3d')
  await user.click(screen.getByRole('button', { name: 'Copy example' }))
  expect(await navigator.clipboard.readText()).toBe(sample)
  await user.click(screen.getByRole('button', { name: 'Copy Base URL' }))
  expect(await navigator.clipboard.readText()).toBe('https://api.example/openapi/v2')
  expect(screen.queryByText('World Labs Marble')).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Tripo' }))
  expect(screen.getByText(/curl -X POST/).textContent).toContain('/v3/generation/text-to-model')
  await user.click(screen.getByRole('button', { name: 'Revoke' }))
  await user.click(screen.getByRole('button', { name: 'Revoke' }))
  expect(await screen.findByRole('button', { name: 'Create key' })).toBeVisible()
  expect(screen.getByRole('heading', {name:/Tripo character generation/})).toBeVisible()
  expect(screen.getByText('1,080')).toBeVisible()
  expect(screen.getByText('65.75')).toBeVisible()
  expect(screen.queryByText('94')).toBeNull()
  expect(screen.queryByText('World Labs Marble')).toBeNull()
})

it.each([true,false])('only fetches a recoverable key on click and offers manual copy, recoverable=%s',async canRevealKey=>{
  const user=userEvent.setup()
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('clipboard unavailable'))
  const info={hasKey:true,canRevealKey,providers:['tripo'],allowance:8,remaining:8,reserved:0,consumed:0,revision:3}
  const fetcher=vi.fn(async(path:string, options:RequestInit)=>{
    const headers={'X-UYi-API-Origin':'https://api.example'}
    if(path==='/api/creator/account') return Response.json(info,{headers})
    expect(path).toBe('/api/creator/key')
    expect(options.method).toBe('GET')
    return Response.json({secret:'example-key'},{headers})
  })
  vi.stubGlobal('fetch',fetcher);window.localStorage.setItem('uyi-l','en')
  render(<LoginApp queryClient={createLoginQueryClient()} router={createLoginRouter(createMemoryHistory({initialEntries:['/creator']}))}/>)
  await screen.findByRole('button',{name:'Replace key'})
  expect(fetcher).toHaveBeenCalledTimes(1)
  expect(screen.getByText('No credit balance has been assigned for this service.')).toBeVisible()
  if(canRevealKey){
    await user.click(screen.getByRole('button',{name:'Copy API Key'}))
    expect(await screen.findByDisplayValue('example-key')).toBeVisible()
    await user.click(screen.getByText('I’ve saved my key'))
    expect(screen.queryByDisplayValue('example-key')).toBeNull()
  }else{
    expect(screen.queryByRole('button',{name:'Copy API Key'})).toBeNull()
    await user.click(screen.getByRole('button',{name:'Replace key'}))
    await user.click(screen.getByRole('button',{name:'Cancel'}))
    expect(fetcher).toHaveBeenCalledTimes(1)
  }
})
