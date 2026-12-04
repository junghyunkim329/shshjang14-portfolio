export function adminExperienceHref(
  search: string,
  options?: { edit: string } | { new: '1' } | { status: 'saved' },
) {
  const params = new URLSearchParams(options)
  if (search) params.set('q', search)
  return params.size > 0 ? `/admin?${params}` : '/admin'
}
