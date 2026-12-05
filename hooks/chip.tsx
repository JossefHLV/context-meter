// The clickable side chip. Runs where the window is drawn; a click asks for the panel.
export default function Chip(props: any, surface: any) {
  const { Box, Text } = surface.elements
  surface.onPointer((event: any) => {
    if (event.type === 'down') surface.post({ open: true })
  })

  return (
    <Box flexDirection="column" width={10}>
      <Text bold color={props.textColor}>
        {props.title}
      </Text>
      <Box flexDirection="row">
        <Text color={props.barColor}>{'━'.repeat(props.filled)}</Text>
        <Text dimColor>{'━'.repeat(10 - props.filled)}</Text>
      </Box>
      <Text dimColor>{props.caption}</Text>
    </Box>
  )
}
