import { INQUIRY_SENT } from '#lib/common/constants.ts';

export var inquiry = $state({ sent: false });

export var watchSent = (): void =>
  void addEventListener(INQUIRY_SENT, () => void (inquiry.sent = true));
