import { List, Row, Sheet } from '../../../ui'

interface AddGroupSheetProps {
  groups: string[]
  onPick: (name: string) => void
  onClose: () => void
}

export function AddGroupSheet({ groups, onPick, onClose }: AddGroupSheetProps) {
  return (
    <Sheet title="Добавить группу мышц" onClose={onClose} size="form" testid="add-group-sheet">
      <List className="border-x-0 md:rounded-none md:border-x-0">
        {groups.map((name) => (
          <Row
            key={name}
            testid="group-option"
            title={name}
            onPress={() => {
              onPick(name)
              onClose()
            }}
          />
        ))}
      </List>
    </Sheet>
  )
}
