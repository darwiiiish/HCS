import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../models/horse.dart';
import '../../l10n/labels.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import '../../theme/horse_status_tint.dart';

/// Lists every one of the member's [horses], [selected] marked, so any of
/// them can be brought to the front in one tap rather than stepped to one
/// bay at a time. Resolves to the index picked, or null if none was.
Future<int?> showHorsePicker(
  BuildContext context, {
  required List<Horse> horses,
  required int selected,
}) {
  HapticFeedback.selectionClick();
  return showModalBottomSheet<int>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    barrierColor: AppColors.scrim,
    builder: (_) => _HorsePickerSheet(horses: horses, selected: selected),
  );
}

class _HorsePickerSheet extends StatelessWidget {
  const _HorsePickerSheet({required this.horses, required this.selected});

  final List<Horse> horses;
  final int selected;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Container(
        margin: const EdgeInsets.fromLTRB(12, 0, 12, 12),
        constraints: BoxConstraints(
          maxHeight: MediaQuery.of(context).size.height * 0.7,
        ),
        // A Material rather than a decoration, so the rows' highlights show.
        child: Material(
          color: AppColors.surfaceContainerLow,
          clipBehavior: Clip.antiAlias,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(24),
            side: BorderSide(
              color: AppColors.surfaceContainerHigh.withValues(alpha: 0.8),
            ),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 18, 20, 8),
                child: Text(
                  context.l10n.yourHorses(horses.length),
                  style: TextStyle(
                    fontFamily: AppFonts.serif,
                    fontSize: 20,
                    height: 1.2,
                    fontWeight: FontWeight.w600,
                    color: AppColors.onSurface,
                  ),
                ),
              ),
              Flexible(
                child: ListView.builder(
                  shrinkWrap: true,
                  padding: const EdgeInsets.only(bottom: 12),
                  itemCount: horses.length,
                  itemBuilder: (context, index) => _HorseRow(
                    horse: horses[index],
                    selected: index == selected,
                    onTap: () => Navigator.of(context).pop(index),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _HorseRow extends StatelessWidget {
  const _HorseRow({
    required this.horse,
    required this.selected,
    required this.onTap,
  });

  final Horse horse;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      selected: selected,
      selectedTileColor: AppColors.primary.withValues(alpha: 0.08),
      contentPadding: const EdgeInsets.symmetric(horizontal: 20),
      leading: Container(
        width: 10,
        height: 10,
        decoration: BoxDecoration(
          color: horse.status.tint,
          shape: BoxShape.circle,
        ),
      ),
      title: Text(
        horse.name,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: TextStyle(
          fontFamily: AppFonts.sans,
          fontSize: 15,
          fontWeight: FontWeight.w600,
          color: selected ? AppColors.primary : AppColors.onSurface,
        ),
      ),
      subtitle: Text(
        '${horse.plate(context.l10n)} · '
        '${horse.status.label(context.l10n)}',
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: TextStyle(
          fontFamily: AppFonts.sans,
          fontSize: 12,
          color: AppColors.outline,
        ),
      ),
      trailing: selected
          ? Icon(Icons.check, size: 20, color: AppColors.primary)
          : null,
      onTap: onTap,
    );
  }
}
