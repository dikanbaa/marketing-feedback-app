import * as React from "react"

export function useFetchOnOpen(open: boolean, onFetch: () => void | Promise<void>) {
  React.useEffect(() => {
    if (!open) return
    void onFetch()
  }, [open, onFetch])
}
