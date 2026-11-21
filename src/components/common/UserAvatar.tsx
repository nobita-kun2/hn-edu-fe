import { useState } from "react";
import { api } from "../../services/api";
import defaultAvatar from "../../assets/default-avatar.png";
import "./UserAvatar.css";

interface UserAvatarProps {
  avatarUrl?: string | null;
  fullName: string;
  /** Square size in px, applied as inline width/height. Omit to size purely via `className` instead (e.g. a non-square photo). */
  size?: number;
  /** Extra class appended to the base "user-avatar" class, for callers that need custom dimensions/shape. */
  className?: string;
}

export function UserAvatar({ avatarUrl, fullName, size, className }: UserAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const src = avatarUrl ? api.getUri({ url: avatarUrl.replace(/^\/api(?=\/)/, "") }) : undefined;

  const style = size !== undefined ? { width: size, height: size } : undefined;
  const classes = className ? `user-avatar ${className}` : "user-avatar";

  return <img src={src && src !== failedUrl ? src : defaultAvatar} alt={fullName} className={classes} style={style}
    onError={() => setFailedUrl(src)} />;
}
