import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import axios from "axios";

export function DialogModalWaktuDemo({
  open,
  onOpenChange,
  row,
  isAqiqahKhitan = false,
  onDataUpdate,
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [waktuDemo, setWaktuDemo] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!row || isLoading) return;
    setIsLoading(true);
    setErrorMessage("");

    const endpoint = isAqiqahKhitan
      ? `/admin/forms/aqiqah-khitan/${row.uuid || row.id}/demo`
      : `/update-demo/${row.id}`;
    try {
      const response = await axios({
        method: isAqiqahKhitan ? "put" : "post",
        url: `${process.env.NEXT_PUBLIC_API_URL}${endpoint}`,
        data: { waktuDemo: isAqiqahKhitan ? Number(waktuDemo) : waktuDemo },
        withCredentials: true,
      });
      onOpenChange(false);
      onDataUpdate(response.data.message);
    } catch (error) {
      setErrorMessage(
        error.response?.data?.error ||
          error.response?.data?.message ||
          "Waktu demo gagal diperbarui."
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!open) {
      setWaktuDemo("");
      setErrorMessage("");
    }
  }, [open]);

  return (
    <AlertDialog open={open} onOpenChange={(nextOpen) => !isLoading && onOpenChange(nextOpen)}>
      <AlertDialogContent className="sm:max-w-[425px]">
        <AlertDialogHeader>
          <AlertDialogTitle>Waktu Demo</AlertDialogTitle>
          <AlertDialogDescription>
            Masukkan waktu demo dalam hari.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid w-full max-w-sm items-center gap-1.5">
              <Label htmlFor="waktuDemo">Masukkan Waktu Demo (Hari)</Label>
              <Input
                id="waktuDemo"
                type="number"
                name="waktuDemo"
                value={waktuDemo}
                onChange={(event) => setWaktuDemo(event.target.value)}
                min="1"
                required
                disabled={isLoading}
                className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
              />
              {errorMessage && (
                <p className="text-sm text-destructive" role="alert">{errorMessage}</p>
              )}
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoading}>Batal</AlertDialogCancel>
            <Button type="submit" disabled={isLoading || !row}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Simpan
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
