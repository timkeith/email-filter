#!/usr/bin/env perl

use strict;
use warnings;
use Utils qw();
use Time::Piece qw(localtime);

my $FILE = 'Code.js';
my $version = localtime->strftime('%Y-%m-%d %H:%M');
print "$FILE version $version\n";

local $_ = Utils::read_file($FILE);
s/^const VERSION = .*/const VERSION = "$version";/
  or error("Did not find VERSION in $FILE");
Utils::write_file($FILE, $_);

system "git commit -a -m . .";
system "git push -v";
system "clasp push";
