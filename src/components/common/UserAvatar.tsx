import { useEffect, useState } from "react";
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
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!avatarUrl) {
      setBlobUrl(null);
      return;
    }
    let cancelled = false;
    let objectUrl: string | null = null;
    // avatarUrl comes back as "/api/profile/get-avatar?userId={userId}"; our axios instance's
    // baseURL already ends in /api, so strip the leading /api to avoid /api/api/...
    const path = avatarUrl.replace(/^\/api/, "");
    api
      .get(path, { responseType: "blob" })
      .then((res) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(res.data);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setBlobUrl(null);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [avatarUrl]);

  const style = size !== undefined ? { width: size, height: size } : undefined;
  const classes = className ? `user-avatar ${className}` : "user-avatar";

  return <img src={blobUrl ?? defaultAvatar} alt={fullName} className={classes} style={style} />;
}
