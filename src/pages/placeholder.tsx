export function PlaceholderPage({ name }: { name: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-white">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-[#17458f]">{name}</h1>
        <p className="mt-2 text-[#898a8d]">Coming soon</p>
      </div>
    </div>
  )
}
