"use client"

import { useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Download, FileIcon, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/shared/PageHeader"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { api, apiErrorMessage } from "@/lib/api"
import { formatBytes, formatDate } from "@/lib/format"
import { useAuthStore } from "@/stores/authStore"
import type { ApiSuccess, FileRecord, Paginated, PresignedUrlResponse } from "@/lib/types"

export default function FilesPage() {
  const qc = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const canUpload = useAuthStore((s) => s.hasPermission("create", "file"))
  const canDelete = useAuthStore((s) => s.hasPermission("delete", "file"))

  const { data, isLoading } = useQuery({
    queryKey: ["files"],
    queryFn: async () =>
      (await api.get<Paginated<FileRecord>>("/files/?limit=50")).data,
  })

  async function handleUpload(file: File) {
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append("file", file)
      await api.post("/files/upload", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      toast.success("File uploaded")
      qc.invalidateQueries({ queryKey: ["files"] })
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  const remove = useMutation({
    mutationFn: async (fileId: string) => api.delete(`/files/${fileId}`),
    onSuccess: () => {
      toast.success("File deleted")
      qc.invalidateQueries({ queryKey: ["files"] })
    },
    onError: (e) => toast.error(apiErrorMessage(e)),
  })

  async function openFile(fileId: string) {
    try {
      const res = await api.get<ApiSuccess<PresignedUrlResponse>>(
        `/files/${fileId}/presigned`
      )
      window.open(res.data.data.url, "_blank")
    } catch (err) {
      toast.error(apiErrorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title="Files"
        description="Upload and manage tenant files (stored in MinIO)"
        action={
          canUpload ? (
            <>
              <input
                ref={inputRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handleUpload(f)
                }}
              />
              <Button
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
              >
                <Upload className="mr-2 h-4 w-4" />
                {uploading ? "Uploading…" : "Upload"}
              </Button>
            </>
          ) : undefined
        }
      />

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead>Uploaded</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.data ?? []).map((f) => (
                  <TableRow key={f.id}>
                    <TableCell className="flex items-center gap-2 font-medium">
                      <FileIcon className="h-4 w-4 text-muted-foreground" />
                      {f.original_name}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {f.mime_type}
                    </TableCell>
                    <TableCell>{formatBytes(f.file_size)}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(f.created_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openFile(f.id)}>
                        <Download className="h-4 w-4" />
                      </Button>
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive"
                          onClick={() => remove.mutate(f.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {(data?.data ?? []).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                      No files uploaded yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
