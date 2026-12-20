import { afterEach, describe, expect, test } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"
import { StatusGrid } from "../components/StatusGrid"
import { getOutages } from "../lib/get-outages"
import { checkSvgImage } from "../status-checks/check-svg-service-health"

const servers: ReturnType<typeof Bun.serve>[] = []
const serve = (handler: () => Response | Promise<Response>) => {
  const server = Bun.serve({ port: 0, fetch: handler })
  servers.push(server)
  return `http://localhost:${server.port}/`
}

afterEach(() => {
  for (const server of servers.splice(0)) server.stop(true)
})

describe("StatusGrid", () => {
  test("renders safely when checks array is empty", () => {
    expect(() => renderToString(<StatusGrid checks={[]} />)).not.toThrow()
  })
})

describe("getOutages", () => {
  test("skips entries with invalid timestamps instead of emitting NaN durations", () => {
    const outages = getOutages([
      {
        timestamp: "invalid-timestamp",
        checks: [{ service: "registry-api", status: "error" }],
      },
      {
        timestamp: "2026-12-19T10:00:00.000Z",
        checks: [{ service: "registry-api", status: "error" }],
      },
      {
        timestamp: "2026-12-19T10:10:00.000Z",
        checks: [{ service: "registry-api", status: "ok" }],
      },
    ])

    expect(outages).toHaveLength(1)
    expect(outages[0].duration).toBe(10 * 60 * 1000)
    expect(Number.isFinite(outages[0].duration)).toBe(true)
  })
})

describe("checkSvgImage", () => {
  test("accepts multiline SVG tags and case-insensitive Content-Type headers", async () => {
    const multilineSvg =
      '<svg\n  xmlns="http://www.w3.org/2000/svg">\n  <path\n    d="M0 0 L1 1"/>\n</svg>'
    const url = serve(
      () =>
        new Response(multilineSvg, {
          headers: {
            "content-type": "Image/SVG+XML; charset=utf-8",
            "cache-control": "public, max-age=300",
          },
        }),
    )

    await expect(checkSvgImage(url)).resolves.toBeUndefined()
  })
})
