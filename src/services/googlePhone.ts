// Local VN mobile format for comparisons, including the +84 international spelling.
export function localMobile(value: string) {
  return value.replace(/\s/g, "").replace(/^\+84/, "0");
}

export function googlePhoneError(value: string) {
  if (!value.trim()) return "Vui lòng nhập số điện thoại.";
  if (!/^0[35789]\d{8}$/.test(localMobile(value))) return "Nhập số di động Việt Nam gồm 10 chữ số hoặc dùng +84.";
}
