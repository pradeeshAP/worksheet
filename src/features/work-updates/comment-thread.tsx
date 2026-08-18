"use client";

import * as React from "react";
import { motion } from "motion/react";
import { CornerDownRight, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useApp } from "@/contexts/app-context";
import { useAuth } from "@/contexts/auth-context";
import { usePermissions } from "@/hooks/use-permissions";
import { cn, timeAgo } from "@/lib/utils";
import type { WorkComment } from "@/types";

function CommentBubble({
  comment,
  onReply,
  isReply,
}: {
  comment: WorkComment;
  onReply: (id: string) => void;
  isReply?: boolean;
}) {
  const { getEmployee } = useApp();
  const { can } = usePermissions();
  const author = getEmployee(comment.authorId);
  if (!author) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("flex gap-2.5", isReply && "ml-8")}
    >
      <UserAvatar employee={author} className="size-8 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="rounded-xl rounded-tl-sm border bg-muted/40 px-3 py-2">
          <div className="mb-0.5 flex items-center gap-2">
            <span className="text-sm font-medium">{author.name}</span>
            {author.role === "SUPER_ADMIN" && (
              <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                Admin
              </span>
            )}
            <span className="text-[11px] text-muted-foreground">{timeAgo(comment.createdAt)}</span>
          </div>
          <p className="whitespace-pre-wrap text-sm text-foreground/90">{comment.body}</p>
        </div>
        {!isReply && can("canComment") && (
          <button
            onClick={() => onReply(comment.id)}
            className="mt-1 ml-1 flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            <CornerDownRight className="size-3" /> Reply
          </button>
        )}
      </div>
    </motion.div>
  );
}

export function CommentThread({
  comments,
  onSubmit,
}: {
  comments: WorkComment[];
  onSubmit: (body: string, parentId: string | null) => void;
}) {
  const { user } = useAuth();
  const { can } = usePermissions();
  const [body, setBody] = React.useState("");
  const [replyTo, setReplyTo] = React.useState<string | null>(null);

  const roots = comments.filter((c) => !c.parentId);
  const repliesOf = (id: string) => comments.filter((c) => c.parentId === id);

  const submit = () => {
    if (!body.trim() || !user) return;
    onSubmit(body.trim(), replyTo);
    setBody("");
    setReplyTo(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold">Discussion</h4>
        <span className="text-xs text-muted-foreground">{comments.length} comments</span>
      </div>

      <div className="space-y-4">
        {roots.length === 0 && (
          <p className="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground">
            No comments yet. Start the conversation.
          </p>
        )}
        {roots.map((c) => (
          <div key={c.id} className="space-y-3">
            <CommentBubble comment={c} onReply={setReplyTo} />
            {repliesOf(c.id).map((r) => (
              <CommentBubble key={r.id} comment={r} onReply={setReplyTo} isReply />
            ))}
          </div>
        ))}
      </div>

      {can("canComment") ? (
        <div className="space-y-2 rounded-xl border bg-card p-3">
          {replyTo && (
            <div className="flex items-center justify-between rounded-md bg-muted px-2 py-1 text-xs">
              <span className="text-muted-foreground">Replying to a comment</span>
              <button onClick={() => setReplyTo(null)} className="font-medium hover:text-destructive">
                Cancel
              </button>
            </div>
          )}
          <div className="flex gap-2.5">
            {user && <UserAvatar employee={user} className="size-8 shrink-0" />}
            <div className="flex-1 space-y-2">
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Add a comment… use @ to mention"
                className="min-h-[64px] resize-none"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
                }}
              />
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground">⌘↵ to send</span>
                <Button size="sm" onClick={submit} disabled={!body.trim()}>
                  <Send className="size-3.5" /> {replyTo ? "Reply" : "Comment"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <p className="rounded-lg border border-dashed py-3 text-center text-xs text-muted-foreground">
          You don&apos;t have permission to comment.
        </p>
      )}
    </div>
  );
}
