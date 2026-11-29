'use client';

import * as React from 'react';
import { CheckCircle2, Scale } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

export function AppealForm() {
  const { pushToast } = useToast();
  const [targetDomainOrId, setTargetDomainOrId] = React.useState('');
  const [organizationName, setOrganizationName] = React.useState('');
  const [contactEmail, setContactEmail] = React.useState('');
  const [supportingUrl, setSupportingUrl] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [submittedId, setSubmittedId] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!targetDomainOrId.trim() || !organizationName.trim() || !contactEmail.trim()) {
      setError('Vui lòng điền đầy đủ tên miền, tổ chức và email liên hệ.');
      return;
    }
    if (reason.trim().length < 20) {
      setError('Vui lòng trình bày lý do yêu cầu xem xét lại (tối thiểu 20 ký tự).');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/appeals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetDomainOrId,
          organizationName,
          contactEmail,
          supportingUrl,
          reason,
        }),
      });
      const data = (await res.json()) as { appeal?: { id: string }; error?: string };
      if (!res.ok || !data.appeal) {
        setError(data.error ?? 'Không thể gửi yêu cầu xem xét lại.');
        setLoading(false);
        return;
      }

      setSubmittedId(data.appeal.id);
      pushToast({
        tone: 'success',
        title: 'Đã ghi nhận yêu cầu xem xét lại',
        message: `Mã tiếp nhận: ${data.appeal.id}`,
      });
    } catch {
      setError('Lỗi kết nối khi gửi yêu cầu.');
    } finally {
      setLoading(false);
    }
  };

  if (submittedId) {
    return (
      <Card className="border-emerald-500/40">
        <CardContent className="p-6 text-center space-y-3">
          <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" aria-hidden="true" />
          <h3 className="text-lg font-bold">Đã tiếp nhận hồ sơ xem xét lại</h3>
          <p className="text-sm text-[var(--text-secondary)]">
            Mã hồ sơ của bạn là <strong className="font-mono">{submittedId}</strong>. Bộ phận kiểm duyệt sẽ đối chiếu chứng cứ kỹ thuật và phản hồi qua email bạn đã cung cấp.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSubmittedId(null);
              setTargetDomainOrId('');
              setReason('');
            }}
          >
            Gửi yêu cầu khác
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card id="appeal">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
          <Scale className="h-5 w-5 text-emerald-500" aria-hidden="true" />
          Biểu mẫu yêu cầu xem xét lại / Đính chính kết luận
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="appeal-domain" className="text-xs font-semibold">
                Tên miền hoặc Mã báo cáo
              </label>
              <Input
                id="appeal-domain"
                value={targetDomainOrId}
                onChange={(e) => setTargetDomainOrId(e.target.value)}
                placeholder="Ví dụ: example.vn hoặc RPT-..."
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="appeal-org" className="text-xs font-semibold">
                Tên đơn vị / Chủ sở hữu
              </label>
              <Input
                id="appeal-org"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="Tên doanh nghiệp hoặc cá nhân"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="appeal-email" className="text-xs font-semibold">
                Email liên hệ chính thức (ưu tiên email theo tên miền)
              </label>
              <Input
                id="appeal-email"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="admin@example.vn"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="appeal-support" className="text-xs font-semibold">
                Đường dẫn tài liệu chứng minh (không bắt buộc)
              </label>
              <Input
                id="appeal-support"
                value={supportingUrl}
                onChange={(e) => setSupportingUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="appeal-reason" className="text-xs font-semibold">
              Lý do đề nghị xem xét lại (tối thiểu 20 ký tự)
            </label>
            <Textarea
              id="appeal-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Mô tả lý do bạn cho rằng kết luận hiện tại cần được kiểm tra lại hoặc đã xử lý sự cố bảo mật..."
            />
          </div>

          {error && (
            <p role="alert" className="text-xs sm:text-sm text-rose-500 font-medium">
              {error}
            </p>
          )}

          <Button type="submit" loading={loading}>
            Gửi yêu cầu xem xét lại
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
