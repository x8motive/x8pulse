import { useState } from "react";
import { format } from "date-fns";
import { Check, CheckCheck, MoreVertical, Reply as ReplyIcon, Pencil, Trash2, Copy, Smile } from "lucide-react";
import { cn } from "@/lib/utils";
import { REACTION_EMOJIS } from "@/lib/chat";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface MessageData {
  id: string;
  content: string;
  sender_id: string;
  created_at: string;
  edited_at: string | null;
  deleted_for_everyone: boolean;
  reply_to: string | null;
  reactions: { user_id: string; emoji: string }[];
}

interface ReplyPreview {
  senderName: string;
  preview: string;
}

interface MessageBubbleProps {
  message: MessageData;
  isMe: boolean;
  read: boolean; // other user has read
  replyPreview: ReplyPreview | null;
  currentUserId: string;
  onReact: (emoji: string) => void;
  onUnreact: () => void;
  onReply: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function MessageBubble({ message, isMe, read, replyPreview, currentUserId, onReact, onUnreact, onReply, onEdit, onDelete }: MessageBubbleProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const myReaction = message.reactions.find((r) => r.user_id === currentUserId)?.emoji;

  if (message.deleted_for_everyone) {
    return (
      <div className={cn("flex", isMe ? "justify-end" : "justify-start")}>
        <div className="max-w-[80%] rounded-2xl bg-muted/40 px-4 py-2 text-xs italic text-muted-foreground">
          🚫 This message was deleted
        </div>
      </div>
    );
  }

  const reactionCounts = message.reactions.reduce<Record<string, number>>((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] ?? 0) + 1;
    return acc;
  }, {});

  const copy = () => navigator.clipboard.writeText(message.content);

  return (
    <div className={cn("group flex flex-col gap-1", isMe ? "items-end" : "items-start")}>
      <div className={cn("flex items-end gap-1 max-w-[85%] sm:max-w-[70%]", isMe && "flex-row-reverse")}>
        <div
          className={cn(
            "relative rounded-2xl px-3 py-2 shadow-sm",
            isMe ? "bg-bubble-me text-bubble-me-foreground rounded-br-sm" : "bg-bubble-them text-bubble-them-foreground rounded-bl-sm",
          )}
        >
          {replyPreview && (
            <div className={cn(
              "mb-1.5 rounded-md border-l-2 px-2 py-1 text-xs",
              isMe ? "border-white/60 bg-white/10" : "border-primary bg-black/20",
            )}>
              <div className="font-semibold opacity-90">{replyPreview.senderName}</div>
              <div className="truncate opacity-75">{replyPreview.preview}</div>
            </div>
          )}
          <div className="whitespace-pre-wrap break-words text-sm">{message.content}</div>
          <div className={cn("mt-0.5 flex items-center gap-1 text-[10px]", isMe ? "justify-end text-bubble-me-foreground/70" : "text-muted-foreground")}>
            {message.edited_at && <span className="italic">edited</span>}
            <span>{format(new Date(message.created_at), "HH:mm")}</span>
            {isMe && (read ? <CheckCheck className="h-3.5 w-3.5 text-sky-300" /> : <CheckCheck className="h-3.5 w-3.5 opacity-70" />)}
            {isMe && !read && false && <Check className="h-3.5 w-3.5" />}
          </div>
        </div>

        <div className="flex flex-col gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
            <PopoverTrigger asChild>
              <button className="grid h-7 w-7 place-items-center rounded-full bg-card text-muted-foreground hover:text-foreground shadow" aria-label="React">
                <Smile className="h-3.5 w-3.5" />
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-1.5" align={isMe ? "end" : "start"}>
              <div className="flex gap-0.5">
                {REACTION_EMOJIS.map((e) => (
                  <button
                    key={e}
                    onClick={() => { if (myReaction === e) onUnreact(); else onReact(e); setPickerOpen(false); }}
                    className={cn(
                      "grid h-8 w-8 place-items-center rounded-full text-lg hover:bg-accent",
                      myReaction === e && "bg-accent",
                    )}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="grid h-7 w-7 place-items-center rounded-full bg-card text-muted-foreground hover:text-foreground shadow" aria-label="More">
                <MoreVertical className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align={isMe ? "end" : "start"}>
              <DropdownMenuItem onClick={onReply}><ReplyIcon className="mr-2 h-4 w-4" /> Reply</DropdownMenuItem>
              <DropdownMenuItem onClick={copy}><Copy className="mr-2 h-4 w-4" /> Copy</DropdownMenuItem>
              {isMe && <DropdownMenuItem onClick={onEdit}><Pencil className="mr-2 h-4 w-4" /> Edit</DropdownMenuItem>}
              {isMe && <DropdownMenuItem onClick={onDelete} className="text-destructive focus:text-destructive"><Trash2 className="mr-2 h-4 w-4" /> Delete for everyone</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {Object.keys(reactionCounts).length > 0 && (
        <div className={cn("flex gap-1", isMe ? "mr-1" : "ml-1")}>
          {Object.entries(reactionCounts).map(([emoji, count]) => (
            <button
              key={emoji}
              onClick={() => { if (myReaction === emoji) onUnreact(); else onReact(emoji); }}
              className={cn(
                "rounded-full border bg-card px-2 py-0.5 text-xs shadow-sm",
                myReaction === emoji && "border-primary bg-primary/20",
              )}
            >
              {emoji} {count}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
